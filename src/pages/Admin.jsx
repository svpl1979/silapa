import React, { useState, useEffect } from 'react';
import { useCompetition } from '../context/CompetitionContext';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';
import { isMockFirebase } from '../firebase/config';
import { syncMasterDataToFirestore } from '../firebase/firestore';
import { 
  ShieldCheck, Save, Settings, Cloud, CheckCircle2, Globe, Server, Zap, Lock,
  Building2, Building, School, Trophy, Calendar, Radio, Sparkles, Award, Clock, ArrowRight, Eye, Check,
  Volume2, RefreshCw, UserCog, Users, UserCheck, Target
} from 'lucide-react';
import SystemLocksControl from '../components/SystemLocksControl';

const Admin = ({ setCurrentPath }) => {
  const {
    settings, updateSettings, competitions, enabledCompetitions, schools,
    networkGroups, networkRegistrations, participants, results, committees,
    reloadData
  } = useCompetition();
  const { addToast } = useToast();
  const { isSuperAdmin, user, allUsers } = useAuth();
  const [isSyncingFirestore, setIsSyncingFirestore] = useState(false);
  const [activeSection, setActiveSection] = useState('stage'); // 'stage' | 'locks' | 'general'

  const handleSyncFirestore = async () => {
    setIsSyncingFirestore(true);
    try {
      const res = await syncMasterDataToFirestore();
      await reloadData();
      addToast(`ซิงค์ขึ้น Firestore สำเร็จ: โรงเรียน ${res.schoolsCount} แห่ง, รายการแข่งขัน ${res.competitionsCount} รายการ, เครือข่าย ${res.networksCount} กลุ่ม`, 'success');
    } catch (e) {
      addToast(`ไม่สามารถซิงค์ข้อมูลขึ้น Firestore ได้: ${e.message}`, 'error');
    } finally {
      setIsSyncingFirestore(false);
    }
  };

  const [title, setTitle] = useState(settings?.title || '');
  const [districtName, setDistrictName] = useState(settings?.districtName || '');
  const [academicYear, setAcademicYear] = useState(settings?.academicYear || '๒๕๖๙');
  const [chairmanName, setChairmanName] = useState(settings?.chairmanName || '');
  const [chairmanPosition, setChairmanPosition] = useState(settings?.chairmanPosition || '');

  // Competition Stage & Status States
  const [stage, setStage] = useState(settings?.competitionStage || 'network');
  const [status, setStatus] = useState(settings?.competitionStatus || 'in_progress');
  const [stageNote, setStageNote] = useState(settings?.competitionStageNote || '');
  const [networkDate, setNetworkDate] = useState(settings?.networkDate || '๑ – ๑๐ พฤศจิกายน ๒๕๖๙');
  const [districtDate, setDistrictDate] = useState(settings?.districtDate || '๑๔ – ๑๗ พฤศจิกายน ๒๕๖๙');
  const [showStatusBanner, setShowStatusBanner] = useState(settings?.showStatusBanner ?? true);

  // Sync state when settings update
  useEffect(() => {
    if (settings) {
      setTitle(settings.title || '');
      setDistrictName(settings.districtName || '');
      setAcademicYear(settings.academicYear || '๒๕๖๙');
      setChairmanName(settings.chairmanName || '');
      setChairmanPosition(settings.chairmanPosition || '');
      setStage(settings.competitionStage || 'network');
      setStatus(settings.competitionStatus || 'in_progress');
      setStageNote(settings.competitionStageNote || '');
      setNetworkDate(settings.networkDate || '๑ – ๑๐ พฤศจิกายน ๒๕๖๙');
      setDistrictDate(settings.districtDate || '๑๔ – ๑๗ พฤศจิกายน ๒๕๖๙');
      setShowStatusBanner(settings.showStatusBanner ?? true);
    }
  }, [settings]);

  const handleApplyPreset = async (targetStage, targetStatus, defaultNote) => {
    setStage(targetStage);
    setStatus(targetStatus);
    const finalNote = defaultNote || stageNote;
    if (defaultNote) setStageNote(defaultNote);

    try {
      await updateSettings({
        competitionStage: targetStage,
        competitionStatus: targetStatus,
        competitionStageNote: finalNote,
      });
      const stageName = targetStage === 'network' ? 'การแข่งขันระดับกลุ่มเครือข่าย' : targetStage === 'district' ? 'การแข่งขันระดับเขตพื้นที่' : 'ทุกระดับ';
      addToast(`กำหนดให้ "${stageName}" (${targetStatus === 'in_progress' ? 'กำลังดำเนินการแข่งขัน' : targetStatus}) เรียบร้อยแล้ว`, 'success');
    } catch (e) {
      addToast('เกิดข้อผิดพลาดในการบันทึกข้อมูล', 'error');
    }
  };

  const handleSaveStageSettings = async (e) => {
    if (e) e.preventDefault();
    try {
      await updateSettings({
        competitionStage: stage,
        competitionStatus: status,
        competitionStageNote: stageNote,
        networkDate,
        districtDate,
        showStatusBanner,
      });
      addToast('บันทึกการกำหนดการแข่งขันเรียบร้อยแล้ว', 'success');
    } catch (e) {
      addToast('เกิดข้อผิดพลาดในการบันทึกข้อมูล', 'error');
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    try {
      await updateSettings({
        title,
        districtName,
        academicYear,
        chairmanName,
        chairmanPosition,
        competitionStage: stage,
        competitionStatus: status,
        competitionStageNote: stageNote,
        networkDate,
        districtDate,
        showStatusBanner,
      });
      addToast('บันทึกการตั้งค่าทั้งหมดเรียบร้อยแล้ว', 'success');
    } catch (e) {
      addToast('เกิดข้อผิดพลาดในการบันทึกข้อมูล', 'error');
    }
  };

  // Guard: Super Admin only
  if (!user) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-4">
        <Lock className="w-12 h-12 text-slate-300" />
        <h2 className="text-slate-600 font-bold font-prompt text-lg">กรุณาเข้าสู่ระบบก่อน</h2>
        <button onClick={() => setCurrentPath('/login')} className="px-5 py-2 rounded-full bg-blue-600 text-white text-xs font-bold cursor-pointer">
          เข้าสู่ระบบ
        </button>
      </div>
    );
  }

  if (!isSuperAdmin) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-4">
        <div className="w-16 h-16 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center">
          <Lock className="w-8 h-8 text-amber-500" />
        </div>
        <div className="text-center space-y-1">
          <h2 className="text-slate-800 font-bold font-prompt text-lg">สงวนสิทธิ์เฉพาะแอดมินสูงสุด (Super Admin)</h2>
          <p className="text-slate-500 text-xs font-sarabun max-w-md">
            หน้านี้สำหรับการตั้งค่าแม่ข่าย (Server, Database, Cloudflare) ซึ่งสงวนสิทธิ์เฉพาะแอดมินสูงสุด (ระดับ 4) เท่านั้น
          </p>
        </div>
        <div className="flex items-center gap-2 pt-2">
          <button
            onClick={() => setCurrentPath('/')}
            className="px-5 py-2 rounded-full bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer hover:bg-slate-200 transition-colors border border-slate-200"
          >
            กลับหน้าแรก
          </button>
          <button
            onClick={() => {
              if (user?.role === 'network_admin') setCurrentPath('/network');
              else if (user?.role === 'district_admin' || user?.role === 'central_admin') setCurrentPath('/district');
              else setCurrentPath('/participants');
            }}
            className="px-5 py-2 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer transition-colors shadow-sm"
          >
            ไปยังหน้าจัดการของคุณ
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 w-full py-2">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div className="flex items-center gap-3.5">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-amber-500 via-orange-500 to-rose-500 text-white shadow-md shadow-amber-500/25 flex items-center justify-center shrink-0">
            <Settings className="w-7 h-7" />
          </div>
          <div>
            <div className="flex items-center gap-2 text-amber-600 text-sm font-bold uppercase tracking-wider mb-0.5">
              <span>Super Admin • Master Control</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold font-prompt text-slate-800">
              ตั้งค่าระบบ &amp; ศูนย์ควบคุมสูงสุด
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 font-sarabun mt-0.5">
              ปรับแต่งข้อมูลการจัดงาน ชื่อเขตพื้นที่ฯ และการเชื่อมต่อบริการคลาวด์
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          <button
            onClick={() => setCurrentPath('/district')}
            className="px-4 py-2.5 rounded-full bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs sm:text-sm flex items-center gap-1.5 transition-colors cursor-pointer border border-slate-200 shadow-xs"
          >
            <Building className="w-4 h-4 text-blue-600" />
            <span>ศูนย์จัดการระดับเขต</span>
          </button>
          <button
            onClick={() => setCurrentPath('/admin/designer')}
            className="px-4 py-2.5 rounded-full bg-gradient-to-r from-blue-600 to-sky-600 hover:from-blue-700 hover:to-sky-700 text-white font-bold text-xs sm:text-sm flex items-center gap-1.5 transition-colors cursor-pointer shadow-md shadow-blue-500/20"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>ออกแบบเกียรติบัตร</span>
          </button>
        </div>
      </div>

      {/* Super Admin Master Control Hub — Access & Manage All Data Domains */}
      {(() => {
        const pendingUsersCount = allUsers.filter(u => u.status === 'pending').length;
        const hubItems = [
          {
            title: 'จัดการแอดมิน & ผู้ใช้',
            desc: 'เพิ่ม/แก้ไข/ลบ/เปลี่ยนสิทธิ์แอดมินทั้ง 4 ระดับ',
            badge: `${allUsers.length} บัญชี`,
            extraBadge: pendingUsersCount > 0 ? `รออนุมัติ ${pendingUsersCount}` : null,
            path: '/admin/users',
            icon: UserCog,
            border: 'border-amber-200/90 hover:border-amber-400',
            iconBox: 'bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-amber-500/25',
            titleHover: 'group-hover:text-amber-600',
            badgeCls: 'bg-amber-100 text-amber-800',
          },
          {
            title: 'จัดการรายชื่อโรงเรียน',
            desc: 'ค้นหา เพิ่ม แก้ไข ลบโรงเรียนและรหัสเข้าสู่ระบบ',
            badge: `${schools.length} แห่ง`,
            path: '/district?tab=schools',
            icon: School,
            border: 'border-blue-200/90 hover:border-blue-400',
            iconBox: 'bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-blue-500/25',
            titleHover: 'group-hover:text-blue-600',
            badgeCls: 'bg-blue-100 text-blue-700',
          },
          {
            title: 'จัดการกลุ่มเครือข่าย',
            desc: 'เพิ่ม/ลบเครือข่าย และแต่งตั้งแอดมินกลุ่ม',
            badge: `${networkGroups.length} กลุ่ม`,
            path: '/district?tab=networks',
            icon: Building2,
            border: 'border-emerald-200/90 hover:border-emerald-400',
            iconBox: 'bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-emerald-500/25',
            titleHover: 'group-hover:text-emerald-600',
            badgeCls: 'bg-emerald-100 text-emerald-700',
          },
          {
            title: 'รายการแข่งขัน (เปิด-ปิด)',
            desc: 'จัดการรายการแข่งขัน แยกระดับชั้น และพิมพ์แยกหมวด',
            badge: `เปิด ${enabledCompetitions.length}/${competitions.length}`,
            path: '/district?tab=competitions',
            icon: Trophy,
            border: 'border-indigo-200/90 hover:border-indigo-400',
            iconBox: 'bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-indigo-500/25',
            titleHover: 'group-hover:text-indigo-600',
            badgeCls: 'bg-indigo-100 text-indigo-700',
          },
          {
            title: 'แข่งขันระดับเครือข่าย',
            desc: 'อนุมัติสมัคร บันทึกคะแนน และโอนตัวแทนทุกกลุ่ม',
            badge: `${networkRegistrations.length} ผู้สมัคร`,
            path: '/network',
            icon: Building,
            border: 'border-teal-200/90 hover:border-teal-400',
            iconBox: 'bg-gradient-to-br from-teal-500 to-cyan-600 text-white shadow-teal-500/25',
            titleHover: 'group-hover:text-teal-600',
            badgeCls: 'bg-teal-100 text-teal-700',
          },
          {
            title: 'ตัวแทน & คะแนนระดับเขต',
            desc: 'ตรวจสอบตัวแทนและบันทึกคะแนนระดับเขตพื้นที่',
            badge: `${participants.length} ตัวแทน`,
            path: '/district?tab=scoring',
            icon: Users,
            border: 'border-sky-200/90 hover:border-sky-400',
            iconBox: 'bg-gradient-to-br from-sky-500 to-blue-600 text-white shadow-sky-500/25',
            titleHover: 'group-hover:text-sky-600',
            badgeCls: 'bg-sky-100 text-sky-700',
          },
          {
            title: 'ผลรางวัล & เกียรติบัตร',
            desc: 'จัดการผลรางวัลทั้งระดับเขต/เครือข่าย และเลขเกียรติบัตร',
            badge: `${results.length} ผลรางวัล`,
            path: '/results',
            icon: Award,
            border: 'border-purple-200/90 hover:border-purple-400',
            iconBox: 'bg-gradient-to-br from-purple-500 to-fuchsia-600 text-white shadow-purple-500/25',
            titleHover: 'group-hover:text-purple-600',
            badgeCls: 'bg-purple-100 text-purple-700',
          },
          {
            title: 'คณะกรรมการตัดสิน',
            desc: 'แต่งตั้ง แก้ไข และลบรายชื่อกรรมการดำเนินงาน',
            badge: `${committees.length} ท่าน`,
            path: '/committees',
            icon: UserCheck,
            border: 'border-rose-200/90 hover:border-rose-400',
            iconBox: 'bg-gradient-to-br from-rose-500 to-pink-600 text-white shadow-rose-500/25',
            titleHover: 'group-hover:text-rose-600',
            badgeCls: 'bg-rose-100 text-rose-700',
          },
        ];

        return (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-sm font-bold font-prompt text-slate-700 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-amber-500" />
                <span>ศูนย์ควบคุมข้อมูลทั้งหมด (Super Admin Master Hub)</span>
              </h2>
              <span className="text-[11px] text-slate-500 font-sarabun">
                เข้าถึงและจัดการข้อมูลทุกส่วนในระบบได้ทันที
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {hubItems.map(item => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.path}
                    onClick={() => setCurrentPath(item.path)}
                    className={`p-4 rounded-[26px] bg-white/95 border shadow-xs hover:shadow-md hover:-translate-y-1 transition-all cursor-pointer flex flex-col justify-between gap-3 group ${item.border}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className={`w-11 h-11 rounded-full flex items-center justify-center shrink-0 group-hover:scale-105 transition-all shadow-md ${item.iconBox}`}>
                        <Icon className="w-5 h-5" />
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full font-prompt ${item.badgeCls}`}>
                          {item.badge}
                        </span>
                        {item.extraBadge && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-red-100 text-red-700 font-prompt animate-pulse">
                            {item.extraBadge}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-end justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className={`font-bold text-sm font-prompt text-slate-800 transition-colors truncate ${item.titleHover}`}>
                          {item.title}
                        </h3>
                        <p className="text-[11px] text-slate-500 font-sarabun mt-0.5 line-clamp-2 leading-snug">
                          {item.desc}
                        </p>
                      </div>
                      <ArrowRight className={`w-4 h-4 text-slate-400 group-hover:translate-x-1 transition-all shrink-0 ${item.titleHover}`} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })()}

      {/* Settings Section Tabs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 p-1.5 rounded-2xl bg-slate-100/90 border border-slate-200/80">
        <button
          type="button"
          onClick={() => setActiveSection('stage')}
          className={`flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold font-prompt transition-all cursor-pointer ${
            activeSection === 'stage'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'bg-white/80 text-slate-700 hover:bg-white'
          }`}
        >
          <Radio className="w-4 h-4" />
          <span>๑. กำหนดระดับ &amp; สถานะแข่งขัน</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveSection('locks')}
          className={`flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold font-prompt transition-all cursor-pointer ${
            activeSection === 'locks'
              ? 'bg-rose-600 text-white shadow-sm'
              : 'bg-white/80 text-slate-700 hover:bg-white'
          }`}
        >
          <Lock className="w-4 h-4" />
          <span>๒. กรอบเวลา &amp; ล็อกระบบ</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveSection('general')}
          className={`flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold font-prompt transition-all cursor-pointer ${
            activeSection === 'general'
              ? 'bg-slate-800 text-white shadow-sm'
              : 'bg-white/80 text-slate-700 hover:bg-white'
          }`}
        >
          <Cloud className="w-4 h-4" />
          <span>๓. ข้อมูลทั่วไป &amp; เชื่อมต่อคลาวด์</span>
        </button>
      </div>

      {/* ========================================================= */}
      {/* 1. COMPETITION STAGE & STATUS CONTROLS (แอดมินกำหนดการแข่งขัน) */}
      {/* ========================================================= */}
      {activeSection === 'stage' && (
      <div className="glass-panel p-6 sm:p-7 rounded-3xl space-y-6 border border-blue-200/90 shadow-md bg-white/95">
        
        {/* Card Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-xl bg-blue-600 text-white flex items-center justify-center font-bold text-base shadow-sm shadow-blue-500/30">
                <Target className="w-4.5 h-4.5" />
              </span>
              <h2 className="text-lg font-bold font-prompt text-slate-800">
                กำหนดระดับและสถานะการแข่งขัน
              </h2>
            </div>
            <p className="text-xs text-slate-500 font-sarabun">
              กำหนดสถานะการดำเนินงานเพื่อแสดงที่หน้าแรก (Landing Page) และให้โรงเรียน/กรรมการรับทราบขั้นตอนปัจจุบัน
            </p>
          </div>

          {/* Current Live Badge */}
          <div className="flex items-center gap-2">
            <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold font-prompt border shadow-xs ${
              status === 'in_progress'
                ? stage === 'network'
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                  : 'bg-blue-50 text-blue-700 border-blue-300'
                : 'bg-amber-50 text-amber-700 border-amber-300'
            }`}>
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
              <span>สถานะ: {stage === 'network' ? 'การแข่งขันระดับกลุ่มเครือข่าย' : stage === 'district' ? 'การแข่งขันระดับเขตพื้นที่' : 'ทุกระดับ'} ({status === 'in_progress' ? 'กำลังแข่งขัน' : status === 'upcoming' ? 'เตรียมการ' : 'สิ้นสุด'})</span>
            </span>
          </div>
        </div>

        {/* 4 Quick Preset Action Buttons */}
        <div className="space-y-2">
          <label className="text-xs font-bold font-prompt text-slate-700 flex items-center gap-1.5">
            <Zap className="w-3.5 h-3.5 text-amber-500" />
            <span>ปุ่มด่วนคลิกเดียวเปลี่ยนทันที (Quick Presets)</span>
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            
            {/* Preset 1: การแข่งขันระดับกลุ่มเครือข่าย */}
            <button
              type="button"
              onClick={() => handleApplyPreset(
                'network', 
                'in_progress', 
                'ขณะนี้ระบบกำลังดำเนินการแข่งขันในระดับกลุ่มเครือข่าย ขอให้โรงเรียนและคณะกรรมการบันทึกคะแนนและตรวจสอบรายชื่อ'
              )}
              className={`p-4 rounded-2xl text-left transition-all border cursor-pointer relative overflow-hidden group ${
                stage === 'network' && status === 'in_progress'
                  ? 'bg-gradient-to-br from-emerald-50 to-teal-50 border-emerald-400 ring-2 ring-emerald-400/30 shadow-sm'
                  : 'bg-white hover:bg-slate-50 border-slate-200 hover:border-emerald-300'
              }`}
            >
              {stage === 'network' && status === 'in_progress' && (
                <span className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-bold">
                  กำลังใช้งาน
                </span>
              )}
              <div className="flex items-center gap-2 mb-2">
                <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold">
                  <Building2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-800 text-xs font-prompt group-hover:text-emerald-700 transition-colors">
                    ระดับกลุ่มเครือข่าย
                  </h3>
                  <span className="text-[10px] text-emerald-600 font-semibold">กำลังดำเนินการแข่งขัน</span>
                </div>
              </div>
              <p className="text-[11px] text-slate-500 font-sarabun leading-relaxed">
                เปิดระบบแข่งขันเครือข่าย บันทึกคะแนนและคัดเลือกตัวแทนเข้าสู่ระดับเขต
              </p>
            </button>

            {/* Preset 2: การแข่งขันระดับเขตพื้นที่ */}
            <button
              type="button"
              onClick={() => handleApplyPreset(
                'district', 
                'in_progress', 
                'ขณะนี้ระบบกำลังดำเนินการแข่งขันในระดับเขตพื้นที่การศึกษา ณ โรงเรียนอนุบาลยโสธร และโรงเรียนในสังกัด'
              )}
              className={`p-4 rounded-2xl text-left transition-all border cursor-pointer relative overflow-hidden group ${
                stage === 'district' && status === 'in_progress'
                  ? 'bg-gradient-to-br from-blue-50 to-sky-50 border-blue-400 ring-2 ring-blue-400/30 shadow-sm'
                  : 'bg-white hover:bg-slate-50 border-slate-200 hover:border-blue-300'
              }`}
            >
              {stage === 'district' && status === 'in_progress' && (
                <span className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-blue-600 text-white text-[10px] font-bold">
                  กำลังใช้งาน
                </span>
              )}
              <div className="flex items-center gap-2 mb-2">
                <div className="w-9 h-9 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center font-bold">
                  <Trophy className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-800 text-xs font-prompt group-hover:text-blue-700 transition-colors">
                    ระดับเขตพื้นที่
                  </h3>
                  <span className="text-[10px] text-blue-600 font-semibold">กำลังดำเนินการแข่งขัน</span>
                </div>
              </div>
              <p className="text-[11px] text-slate-500 font-sarabun leading-relaxed">
                เปิดระบบแข่งขันระดับเขต ตัดสินคะแนนตัวแทน และประกาศผลรวมทุกรายการ
              </p>
            </button>

            {/* Preset 3: เตรียมการแข่งขัน / รับสมัคร */}
            <button
              type="button"
              onClick={() => handleApplyPreset(
                stage, 
                'upcoming', 
                'ระบบกำลังเปิดรับสมัครและตรวจสอบรายชื่อผู้เข้าแข่งขัน'
              )}
              className={`p-4 rounded-2xl text-left transition-all border cursor-pointer relative overflow-hidden group ${
                status === 'upcoming'
                  ? 'bg-gradient-to-br from-amber-50 to-orange-50 border-amber-400 ring-2 ring-amber-400/30 shadow-sm'
                  : 'bg-white hover:bg-slate-50 border-slate-200 hover:border-amber-300'
              }`}
            >
              {status === 'upcoming' && (
                <span className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-amber-600 text-white text-[10px] font-bold">
                  กำลังใช้งาน
                </span>
              )}
              <div className="flex items-center gap-2 mb-2">
                <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center font-bold">
                  <Calendar className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-800 text-xs font-prompt group-hover:text-amber-700 transition-colors">
                    เตรียมการแข่งขัน
                  </h3>
                  <span className="text-[10px] text-amber-600 font-semibold">เปิดรับสมัคร / ตรวจสอบ</span>
                </div>
              </div>
              <p className="text-[11px] text-slate-500 font-sarabun leading-relaxed">
                สถานะเตรียมความพร้อม เปิดให้โรงเรียนส่งชื่อนักเรียนและครูผู้ฝึกสอน
              </p>
            </button>

            {/* Preset 4: สิ้นสุดการแข่งขัน / ประกาศผลทางการ */}
            <button
              type="button"
              onClick={() => handleApplyPreset(
                stage, 
                'completed', 
                'การแข่งขันเสร็จสิ้นสมบูรณ์แล้ว สามารถตรวจสอบผลและพิมพ์เกียรติบัตรได้ทันที'
              )}
              className={`p-4 rounded-2xl text-left transition-all border cursor-pointer relative overflow-hidden group ${
                status === 'completed'
                  ? 'bg-gradient-to-br from-purple-50 to-indigo-50 border-purple-400 ring-2 ring-purple-400/30 shadow-sm'
                  : 'bg-white hover:bg-slate-50 border-slate-200 hover:border-purple-300'
              }`}
            >
              {status === 'completed' && (
                <span className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-purple-600 text-white text-[10px] font-bold">
                  กำลังใช้งาน
                </span>
              )}
              <div className="flex items-center gap-2 mb-2">
                <div className="w-9 h-9 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center font-bold">
                  <Award className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-800 text-xs font-prompt group-hover:text-purple-700 transition-colors">
                    สิ้นสุดการแข่งขัน
                  </h3>
                  <span className="text-[10px] text-purple-600 font-semibold">ประกาศผลเป็นทางการ</span>
                </div>
              </div>
              <p className="text-[11px] text-slate-500 font-sarabun leading-relaxed">
                สรุปผลทุกรายการ ปิดการรับส่งผล พร้อมเปิดดาวน์โหลดเกียรติบัตร
              </p>
            </button>

          </div>
        </div>

        {/* Detailed Stage Customization Sub-Form */}
        <div className="bg-slate-50/80 p-5 rounded-2xl border border-slate-200 space-y-4">
          <h3 className="text-xs font-bold font-prompt text-slate-700 flex items-center justify-between">
            <span>ปรับแต่งรายละเอียดและข้อความประกาศ</span>
            <span className="text-[10px] text-slate-400 font-normal">แสดงผลบนหน้าแรกอัตโนมัติ</span>
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            
            {/* Level selection */}
            <div>
              <label className="text-slate-600 block mb-1.5 font-medium">ระดับการแข่งขันที่กำลังดำเนินการ</label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'network', label: 'ระดับกลุ่มเครือข่าย', icon: Building2 },
                  { id: 'district', label: 'ระดับเขตพื้นที่', icon: Trophy },
                  { id: 'both', label: 'ทั้งสองระดับ', icon: Sparkles },
                ].map(item => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setStage(item.id)}
                    className={`py-2 px-2 rounded-xl text-xs font-bold font-prompt border transition-all flex flex-col items-center gap-1 cursor-pointer ${
                      stage === item.id
                        ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <item.icon className="w-4 h-4" />
                    <span className="text-[11px] truncate w-full text-center">{item.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Status selection */}
            <div>
              <label className="text-slate-600 block mb-1.5 font-medium">สถานะของระบบ</label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  { id: 'in_progress', label: 'กำลังแข่งขัน', color: 'emerald' },
                  { id: 'upcoming', label: 'เปิดรับสมัคร', color: 'amber' },
                  { id: 'completed', label: 'เสร็จสิ้น', color: 'purple' },
                  { id: 'paused', label: 'พักชั่วคราว', color: 'slate' },
                ].map(item => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setStatus(item.id)}
                    className={`py-2 px-2 rounded-xl text-xs font-bold font-prompt border transition-all text-center cursor-pointer ${
                      status === item.id
                        ? 'bg-slate-800 text-white border-slate-800 shadow-xs ring-2 ring-blue-400'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <span className="text-[11px]">{item.label}</span>
                  </button>
                ))}
              </div>
            </div>

          </div>

          {/* Announcement text */}
          <div>
            <label className="text-slate-600 block mb-1 font-medium flex items-center justify-between">
              <span>ข้อความประกาศสถานะการแข่งขัน (แสดงในแถบหน้าแรก)</span>
              <span className="text-[10px] text-slate-400">ข้อความประกาศประชาสัมพันธ์</span>
            </label>
            <input
              type="text"
              value={stageNote}
              onChange={(e) => setStageNote(e.target.value)}
              placeholder="เช่น ขณะนี้ระบบกำลังดำเนินการแข่งขันในระดับกลุ่มเครือข่าย..."
              className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-800 focus:outline-none focus:border-blue-500 font-sarabun text-xs"
            />
          </div>

          {/* Schedule dates */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="text-slate-600 block mb-1 font-medium">กำหนดการแข่งขัน ระดับกลุ่มเครือข่าย</label>
              <input
                type="text"
                value={networkDate}
                onChange={(e) => setNetworkDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-800 focus:outline-none focus:border-blue-500 font-sarabun"
              />
            </div>
            <div>
              <label className="text-slate-600 block mb-1 font-medium">กำหนดการแข่งขัน ระดับเขตพื้นที่</label>
              <input
                type="text"
                value={districtDate}
                onChange={(e) => setDistrictDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-800 focus:outline-none focus:border-blue-500 font-sarabun"
              />
            </div>
          </div>

          {/* Visibility toggle & Save Stage Button */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-200">
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={showStatusBanner}
                onChange={(e) => setShowStatusBanner(e.target.checked)}
                className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 border-slate-300"
              />
              <span className="text-xs text-slate-700 font-medium">
                แสดงแถบสถานะการแข่งขันที่หน้าแรก (Landing Page Status Banner)
              </span>
            </label>

            <button
              type="button"
              onClick={handleSaveStageSettings}
              className="px-5 py-2 rounded-full bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-sm flex items-center justify-center gap-1.5 cursor-pointer transition-all"
            >
              <Save className="w-3.5 h-3.5" />
              <span>บันทึกสถานะการแข่งขัน</span>
            </button>
          </div>

        </div>

      </div>
      )}

      {/* System Access & Timeline Locks Control */}
      {activeSection === 'locks' && <SystemLocksControl />}

      {activeSection === 'general' && (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        
        {/* Settings Form */}
        <form onSubmit={handleSaveSettings} className="glass-panel p-6 rounded-3xl space-y-4 text-xs">
          <h2 className="font-bold text-slate-800 text-sm font-prompt border-b border-slate-100 pb-2">
            ข้อมูลทั่วไปของการแข่งขัน
          </h2>

          <div>
            <label className="text-slate-600 block mb-1 font-medium">ชื่อโครงการ/งานแข่งขัน</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 focus:outline-none focus:border-blue-500 font-sarabun"
            />
          </div>

          <div>
            <label className="text-slate-600 block mb-1 font-medium">ชื่อเขตพื้นที่การศึกษา</label>
            <input
              type="text"
              value={districtName}
              onChange={(e) => setDistrictName(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 focus:outline-none focus:border-blue-500 font-sarabun"
            />
          </div>

          <div>
            <label className="text-slate-600 block mb-1 font-medium">ปีการศึกษา</label>
            <input
              type="text"
              value={academicYear}
              onChange={(e) => setAcademicYear(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 focus:outline-none focus:border-blue-500 font-sarabun"
            />
          </div>

          <div>
            <label className="text-slate-600 block mb-1 font-medium">ชื่อประธานจัดงาน</label>
            <input
              type="text"
              value={chairmanName}
              onChange={(e) => setChairmanName(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 focus:outline-none focus:border-blue-500 font-sarabun"
            />
          </div>

          <div>
            <label className="text-slate-600 block mb-1 font-medium">ตำแหน่งประธาน</label>
            <input
              type="text"
              value={chairmanPosition}
              onChange={(e) => setChairmanPosition(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 focus:outline-none focus:border-blue-500 font-sarabun"
            />
          </div>

          <div className="pt-2">
            <button
              type="submit"
              className="w-full py-2.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs shadow-sm flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>บันทึกการตั้งค่า</span>
            </button>
          </div>
        </form>

        {/* Connection status panels */}
        <div className="space-y-4">
          
          {/* Firebase Active Config Card */}
          <div className="glass-panel p-6 rounded-3xl space-y-3.5 text-xs">
            <h3 className="font-bold text-slate-800 text-sm font-prompt border-b border-slate-100 pb-2 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Cloud className="w-4 h-4 text-blue-600" />
                <span>สถานะการเชื่อมต่อ Firebase Active Config</span>
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-600 border border-emerald-200 text-[10px] font-bold">
                Active
              </span>
            </h3>

            <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-2 text-[11px] font-mono text-slate-700">
              <div className="flex justify-between">
                <span className="text-slate-400">Project ID:</span>
                <span className="font-bold text-blue-600">silapa</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Auth Domain:</span>
                <span>silapa.firebaseapp.com</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Storage Bucket:</span>
                <span>silapa.firebasestorage.app</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Measurement ID:</span>
                <span className="text-emerald-600">G-2NT3MNH2XB</span>
              </div>
              <div className="flex justify-between pt-1 border-t border-slate-200/80">
                <span className="text-slate-400">ข้อมูลในระบบ:</span>
                <span className="font-bold text-slate-700">บัญชี {allUsers.length} • โรงเรียน {schools.length} • รายการ {competitions.length}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleSyncFirestore}
              disabled={isSyncingFirestore || isMockFirebase}
              className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white font-bold text-xs shadow-sm flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed transition-all"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncingFirestore ? 'animate-spin' : ''}`} />
              <span>{isSyncingFirestore ? 'กำลังซิงค์ข้อมูลขึ้น Firestore...' : 'ซิงค์ข้อมูลโรงเรียน & รายการแข่งขันขึ้น Firestore'}</span>
            </button>
          </div>

          {/* Cloudflare Connection Status Card */}
          <div className="glass-panel p-6 rounded-3xl space-y-3.5 text-xs">
            <h3 className="font-bold text-slate-800 text-sm font-prompt border-b border-slate-100 pb-2 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Globe className="w-4 h-4 text-orange-500" />
                <span>สถานะการเชื่อมต่อ Cloudflare Services</span>
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-600 border border-amber-200 text-[10px] font-bold">
                พร้อมรับการตั้งค่า
              </span>
            </h3>

            <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-2 text-[11px] font-mono text-slate-700">
              <div className="flex justify-between">
                <span className="text-slate-400">Zone / Domain:</span>
                <span className="font-bold text-orange-600">silapa.edu.go.th</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">R2 Storage Bucket:</span>
                <span className="text-slate-600">silapa-certificates-r2</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">CDN & Cache Status:</span>
                <span className="text-emerald-600 font-semibold">Active / Encrypted</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Worker API Endpoint:</span>
                <span className="text-slate-600">https://api.silapa.workers.dev</span>
              </div>
            </div>

            <p className="text-[11px] text-slate-500 font-sarabun italic">
              * ส่วนนี้สร้างเตรียมไว้พร้อมอัปเดตค่า Cloudflare API Token, Zone ID, Account ID หรือ R2 Bucket ตามที่คุณส่งให้อีกครั้งครับ
            </p>
          </div>

        </div>

      </div>
      )}

    </div>
  );
};

export default Admin;
