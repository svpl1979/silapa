import React, { useState, useEffect } from 'react';
import { useCompetition } from '../context/CompetitionContext';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';
import { isMockFirebase } from '../firebase/config';
import {
  syncMasterDataToFirestore,
  saveDriveSecrets,
  stripLegacyDriveTokenFromSettings,
  exportFullDatabaseBackup,
  clearTestCompetitionData,
} from '../firebase/firestore';
import {
  extractDriveFolderId,
  isStorageUploadEnabled,
  testGoogleDriveConnection,
  buildAppsScriptCode,
  setDriveStorageConfig,
} from '../firebase/storageService';
import { 
  ShieldCheck, Save, Settings, Cloud, CheckCircle2, Globe, Server, Zap, Lock,
  Building2, Building, School, Trophy, Calendar, Radio, Sparkles, Award, Clock, ArrowRight, Eye, Check,
  Volume2, RefreshCw, UserCog, Users, UserCheck, Target,
  HardDrive, Copy, CheckCheck, ExternalLink, KeyRound, FolderOpen, Loader2, Code2,
  Database, Download, PowerOff, Trash2, AlertTriangle
} from 'lucide-react';
import { getNetworkScheduleStatus } from '../utils/scheduleUtils';
import SystemLocksControl from '../components/SystemLocksControl';

const Admin = ({ setCurrentPath }) => {
  const {
    settings, updateSettings, competitions, enabledCompetitions, schools,
    networkGroups, networkRegistrations, participants, results, committees,
    reloadData, driveSecretToken, setDriveSecretToken,
    networkSchedules, systemLocks, closeAllOpenNetworks
  } = useCompetition();
  const { addToast, confirmDialog, promptDialog } = useToast();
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

  // Google Drive Image Storage States (free alternative to Firebase Storage)
  const [driveEnabled, setDriveEnabled] = useState(Boolean(settings?.driveStorage?.enabled));
  const [driveWebAppUrl, setDriveWebAppUrl] = useState(settings?.driveStorage?.webAppUrl || '');
  const [driveFolderId, setDriveFolderId] = useState(settings?.driveStorage?.folderId || '');
  const [driveSecret, setDriveSecret] = useState(
    driveSecretToken || settings?.driveStorage?.uploadToken || ''
  );
  const [driveFolderName, setDriveFolderName] = useState(settings?.driveStorage?.folderName || '');
  const [isTestingDrive, setIsTestingDrive] = useState(false);
  const [isSavingDrive, setIsSavingDrive] = useState(false);
  const [showScriptGuide, setShowScriptGuide] = useState(false);
  const [copiedScript, setCopiedScript] = useState(false);
  const [driveTestResult, setDriveTestResult] = useState(null);
  const [isExportingBackup, setIsExportingBackup] = useState(false);
  const [lastBackupInfo, setLastBackupInfo] = useState(null);
  const [isClosingAllNetworks, setIsClosingAllNetworks] = useState(false);
  const [resetIncludeCommittees, setResetIncludeCommittees] = useState(false);
  const [resetCloseNetworks, setResetCloseNetworks] = useState(true);
  const [isClearingTestData, setIsClearingTestData] = useState(false);
  const [lastResetInfo, setLastResetInfo] = useState(null);

  const openNetworksCount = React.useMemo(() => {
    const names = (networkGroups || [])
      .map((g) => (typeof g === 'string' ? g : g?.name || ''))
      .filter(Boolean);
    return names.filter(
      (net) => getNetworkScheduleStatus(networkSchedules, net, systemLocks).isCompetitionOpen
    ).length;
  }, [networkGroups, networkSchedules, systemLocks]);

  const handleCloseAllOpenNetworks = async () => {
    if (openNetworksCount === 0) return;
    const ok = await confirmDialog({
      title: 'ปิดทุกเครือข่ายที่เปิดแข่งขันอยู่',
      message: `ต้องการปิดการแข่งขันของทั้ง ${openNetworksCount} กลุ่มเครือข่ายที่เปิดอยู่ กลับเป็นสถานะ "รอเปิด" ทั้งหมดหรือไม่?\n(รายชื่อผู้สมัครและคะแนนทั้งหมดจะยังอยู่ครบ ไม่ถูกลบ)`,
      confirmText: `ยืนยันปิดทั้ง ${openNetworksCount} กลุ่ม`,
      variant: 'danger',
    });
    if (!ok) return;
    setIsClosingAllNetworks(true);
    try {
      const { closedCount } = await closeAllOpenNetworks();
      addToast(
        `ปิดการแข่งขันเรียบร้อยแล้วทั้งหมด ${closedCount} กลุ่มเครือข่าย (กลับเป็นสถานะ "รอเปิด")`,
        'success'
      );
    } catch (err) {
      addToast(err?.message || 'ไม่สามารถปิดกลุ่มเครือข่ายทั้งหมดได้', 'error');
    } finally {
      setIsClosingAllNetworks(false);
    }
  };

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
      if (settings.driveStorage && typeof settings.driveStorage === 'object') {
        setDriveEnabled(Boolean(settings.driveStorage.enabled));
        setDriveWebAppUrl(settings.driveStorage.webAppUrl || '');
        setDriveFolderId(settings.driveStorage.folderId || '');
        setDriveFolderName(settings.driveStorage.folderName || '');
      }
    }
  }, [settings]);

  useEffect(() => {
    const resolvedSecret = driveSecretToken || settings?.driveStorage?.uploadToken || '';
    if (resolvedSecret) {
      setDriveSecret(resolvedSecret);
    }
  }, [driveSecretToken, settings?.driveStorage?.uploadToken]);

  const handleGenerateDriveSecret = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
    let token = 'silapa_';
    for (let i = 0; i < 20; i += 1) {
      token += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setDriveSecret(token);
    addToast('สร้างรหัสความปลอดภัยอัปโหลดใหม่แล้ว — อย่าลืมคัดลอกโค้ด Apps Script ใหม่และกดบันทึก', 'info');
  };

  const handleCopyAppsScript = async () => {
    const cleanFolder = extractDriveFolderId(driveFolderId);
    const code = buildAppsScriptCode({
      folderId: cleanFolder,
      uploadToken: driveSecret.trim(),
    });
    try {
      await navigator.clipboard.writeText(code);
      setCopiedScript(true);
      addToast('คัดลอกโค้ด Apps Script (Code.gs) เรียบร้อยแล้ว นำไปวางที่ script.google.com ได้เลย', 'success');
      setTimeout(() => setCopiedScript(false), 3000);
    } catch {
      addToast('ไม่สามารถคัดลอกอัตโนมัติได้ กรุณากดเปิดดูวิธีตั้งค่าแล้วคัดลอกด้วยตนเอง', 'warning');
      setShowScriptGuide(true);
    }
  };

  const handleTestDrive = async () => {
    const cleanUrl = driveWebAppUrl.trim();
    const cleanFolder = extractDriveFolderId(driveFolderId);
    if (!cleanUrl) {
      addToast('กรุณากรอก Google Apps Script Web App URL ก่อนทดสอบ', 'warning');
      return;
    }
    if (!cleanFolder) {
      addToast('กรุณากรอก Google Drive Folder URL หรือ Folder ID ก่อนทดสอบ', 'warning');
      return;
    }
    setIsTestingDrive(true);
    setDriveTestResult(null);
    try {
      const res = await testGoogleDriveConnection({
        webAppUrl: cleanUrl,
        folderId: cleanFolder,
        uploadToken: driveSecret.trim(),
      });
      setDriveTestResult(res);
      if (res.ok) {
        setDriveFolderId(res.folderId || cleanFolder);
        setDriveFolderName(res.folderName || '');
        addToast(`เชื่อมต่อ Google Drive สำเร็จ: โฟลเดอร์ "${res.folderName || res.folderId}"`, 'success');
      } else {
        addToast(res.error || 'ไม่สามารถเชื่อมต่อ Google Drive ได้', 'error');
      }
    } finally {
      setIsTestingDrive(false);
    }
  };

  const handleSaveDriveSettings = async (e) => {
    e.preventDefault();
    const cleanUrl = driveWebAppUrl.trim();
    const cleanFolder = extractDriveFolderId(driveFolderId);
    if (driveEnabled && !cleanUrl) {
      addToast('กรุณากรอก Google Apps Script Web App URL ก่อนเปิดใช้งาน', 'warning');
      return;
    }
    if (driveEnabled && !cleanFolder) {
      addToast('กรุณากรอก Google Drive Folder URL หรือ Folder ID ก่อนเปิดใช้งาน', 'warning');
      return;
    }
    setIsSavingDrive(true);
    try {
      const cleanToken = driveSecret.trim();
      const publicDriveCfg = {
        enabled: driveEnabled,
        webAppUrl: cleanUrl,
        folderId: cleanFolder,
        folderName: driveFolderName.trim(),
        updatedAt: new Date().toISOString(),
      };
      await saveDriveSecrets({ uploadToken: cleanToken });
      await updateSettings({ driveStorage: publicDriveCfg });
      await stripLegacyDriveTokenFromSettings();
      if (typeof setDriveSecretToken === 'function') {
        setDriveSecretToken(cleanToken);
      }
      setDriveStorageConfig({ ...publicDriveCfg, uploadToken: cleanToken });
      setDriveFolderId(cleanFolder);
      addToast(
        driveEnabled
          ? 'บันทึกและเปิดใช้งานจัดเก็บรูปภาพบน Google Drive เรียบร้อยแล้ว (แยกรหัสความปลอดภัยแล้ว)'
          : 'บันทึกการตั้งค่า Google Drive เรียบร้อยแล้ว (ปิดใช้งานชั่วคราว — ใช้โหมดบีบอัดสำรอง)',
        'success'
      );
    } catch (err) {
      addToast(err?.message || 'ไม่สามารถบันทึกการตั้งค่า Google Drive ได้', 'error');
    } finally {
      setIsSavingDrive(false);
    }
  };

  const handleExportFullBackup = async () => {
    setIsExportingBackup(true);
    try {
      const backup = await exportFullDatabaseBackup();
      const jsonText = JSON.stringify(backup, null, 2);
      const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
      const now = new Date();
      const pad = (n) => String(n).padStart(2, '0');
      const fileName = `silapa-backup-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}.json`;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      setLastBackupInfo({
        fileName,
        exportedAt: now.toLocaleString('th-TH'),
        totalDocuments: backup.totalDocuments,
        sizeKB: Math.max(1, Math.round(blob.size / 1024)),
      });
      addToast(`ดาวน์โหลดไฟล์สำรองฐานข้อมูลเรียบร้อยแล้ว (${backup.totalDocuments} รายการ)`, 'success');
    } catch (err) {
      addToast(err?.message || 'ไม่สามารถสำรองฐานข้อมูลได้', 'error');
    } finally {
      setIsExportingBackup(false);
    }
  };

  const handleClearTestData = async () => {
    const confirmPhrase = 'ล้างข้อมูลทดสอบ';
    const firstOk = await confirmDialog({
      title: 'ล้างข้อมูลทดสอบก่อนเปิดรับสมัครจริง',
      message: [
        'ระบบจะลบข้อมูลทดสอบต่อไปนี้:',
        '• รายชื่อผู้สมัครระดับเครือข่าย และตัวแทนระดับเขต',
        '• คะแนน ผลประกาศ คำร้องขอแก้ไข และเกียรติบัตรที่ออกแล้ว',
        resetIncludeCommittees ? '• รายชื่อคณะกรรมการตัดสิน' : null,
        resetCloseNetworks ? '• ปิดสถานะทุกกลุ่มเครือข่ายกลับเป็น "รอเปิด"' : null,
        '',
        'ข้อมูลที่เก็บไว้ครบไม่ถูกลบ:',
        '• รายชื่อโรงเรียน, 18 กลุ่มเครือข่าย, รายการแข่งขัน',
        '• บัญชีผู้ใช้/แอดมินทั้งหมด, แม่แบบเกียรติบัตร, หน้าเกี่ยวกับ, ตั้งค่า Google Drive',
        '',
        'แนะนำให้กด "ดาวน์โหลดไฟล์สำรองฐานข้อมูล (.json)" ด้านบนเก็บไว้ก่อนดำเนินการครับ',
      ]
        .filter((line) => line !== null)
        .join('\n'),
      confirmText: 'ไปขั้นยืนยันรหัสคำสั่ง',
      variant: 'danger',
    });
    if (!firstOk) return;

    const typed = await promptDialog({
      title: 'ยืนยันความปลอดภัยชั้นที่ 2',
      message: `พิมพ์คำว่า "${confirmPhrase}" ให้ตรงทุกตัวอักษรเพื่อยืนยันการล้างข้อมูลทดสอบ`,
      placeholder: confirmPhrase,
      confirmText: 'ยืนยันล้างข้อมูลทดสอบ',
      cancelText: 'ยกเลิก',
    });
    if (typed === null) return;
    if (String(typed).trim() !== confirmPhrase) {
      addToast(`ข้อความยืนยันไม่ตรงกับ "${confirmPhrase}" จึงยกเลิกการล้างข้อมูล`, 'warning');
      return;
    }

    setIsClearingTestData(true);
    try {
      const res = await clearTestCompetitionData({
        includeCommittees: resetIncludeCommittees,
        resetNetworksToWait: resetCloseNetworks,
        currentSettings: settings,
      });
      await reloadData();
      setLastResetInfo({
        at: new Date().toLocaleString('th-TH'),
        totalDeleted: res.totalDeleted,
        resetNetworksCount: res.resetNetworksCount,
      });
      addToast(
        `ล้างข้อมูลทดสอบเรียบร้อยแล้ว (${res.totalDeleted.toLocaleString()} รายการ) พร้อมเปิดใช้งานจริง`,
        'success'
      );
    } catch (err) {
      addToast(err?.message || 'เกิดข้อผิดพลาดในการล้างข้อมูลทดสอบ', 'error');
    } finally {
      setIsClearingTestData(false);
    }
  };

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
            หน้านี้สำหรับการตั้งค่าแม่ข่าย (Server, Database, Google Drive) ซึ่งสงวนสิทธิ์เฉพาะแอดมินสูงสุด (ระดับ 4) เท่านั้น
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
            desc: 'เพิ่ม/ลบเครือข่าย และสั่งเปิด-ปิดการแข่งขันทุกกลุ่ม',
            badge: `${networkGroups.length} กลุ่ม`,
            extraBadge: openNetworksCount > 0 ? `เปิดอยู่ ${openNetworksCount} กลุ่ม` : null,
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

        {/* Quick Super Admin Control Bar for Open Networks */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-slate-50 border border-slate-200/90">
          <div className="flex items-center gap-3 min-w-0">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${openNetworksCount > 0 ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'}`}>
              <Building2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-bold font-prompt text-slate-800">
                กำลังเปิดแข่งขันอยู่{' '}
                <span className={openNetworksCount > 0 ? 'text-emerald-700' : 'text-slate-600'}>
                  {openNetworksCount} / {networkGroups.length}
                </span>{' '}
                กลุ่มเครือข่าย
              </div>
              <p className="text-[11px] text-slate-500 font-sarabun">
                ปิดกลุ่มเครือข่ายที่เปิดทดลองระบบได้ทันที โดยไม่ต้องเข้าสู่บัญชีแอดมินของแต่ละเครือข่าย (ข้อมูลไม่ถูกลบ)
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {openNetworksCount > 0 && (
              <button
                type="button"
                disabled={isClosingAllNetworks}
                onClick={handleCloseAllOpenNetworks}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-xs font-bold font-prompt shadow-xs cursor-pointer transition-colors"
              >
                <PowerOff className="w-3.5 h-3.5" />
                <span>
                  {isClosingAllNetworks
                    ? 'กำลังปิดทุกเครือข่าย...'
                    : `ปิดทุกเครือข่ายที่เปิดอยู่ (${openNetworksCount})`}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setCurrentPath('/district?tab=networks')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-bold font-prompt cursor-pointer transition-colors"
            >
              <span>จัดการเปิด-ปิดรายเครือข่าย</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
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
                <span className="text-slate-400">จัดเก็บภาพ:</span>
                <span className={isStorageUploadEnabled() ? 'text-emerald-600 font-bold' : 'text-amber-600 font-bold'}>
                  {isStorageUploadEnabled() ? 'Google Drive (เชื่อมต่อแล้ว)' : 'Google Drive (ไม่ใช้ Firebase Storage)'}
                </span>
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

          {/* Google Drive Image Storage Card (Free replacement for Firebase Storage) */}
          <form onSubmit={handleSaveDriveSettings} className="glass-panel p-6 rounded-3xl space-y-4 text-xs border border-emerald-200/90 bg-white/95">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
              <div className="flex items-center gap-2">
                <HardDrive className="w-4 h-4 text-emerald-600" />
                <div>
                  <h3 className="font-bold text-slate-800 text-sm font-prompt leading-tight">
                    จัดเก็บรูปภาพบน Google Drive (ฟรี 0 บาท)
                  </h3>
                  <p className="text-[11px] text-slate-500 font-sarabun">
                    แทนที่ Firebase Storage — ไม่ต้องอัปเกรด Blaze และไม่ต้องผูกบัตรเครดิต
                  </p>
                </div>
              </div>
              <span
                className={`px-2.5 py-0.5 rounded-full border text-[10px] font-bold font-prompt ${
                  isStorageUploadEnabled()
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-amber-50 text-amber-700 border-amber-200'
                }`}
              >
                {isStorageUploadEnabled() ? 'เชื่อมต่อแล้ว' : 'ยังไม่เชื่อมต่อ — ใช้โหมดบีบอัดสำรอง'}
              </span>
            </div>

            <label className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-emerald-50/70 border border-emerald-200/70 cursor-pointer">
              <div className="min-w-0">
                <div className="font-bold text-slate-800 font-prompt text-xs">
                  เปิดใช้งานจัดเก็บรูปภาพบน Google Drive
                </div>
                <div className="text-[11px] text-slate-600 font-sarabun">
                  เมื่อเปิดใช้งาน รูปบัตรประจำตัว รูปคณะทำงาน และไฟล์เกียรติบัตรจะถูกอัปโหลดขึ้น Drive อัตโนมัติ
                </div>
              </div>
              <input
                type="checkbox"
                checked={driveEnabled}
                onChange={(e) => setDriveEnabled(e.target.checked)}
                className="w-4 h-4 accent-emerald-600 shrink-0 cursor-pointer"
              />
            </label>

            <div className="space-y-3">
              <div>
                <label className="flex items-center gap-1.5 text-slate-700 font-bold mb-1 font-prompt">
                  <FolderOpen className="w-3.5 h-3.5 text-emerald-600" />
                  <span>ลิงก์โฟลเดอร์ Google Drive หรือ Folder ID</span>
                </label>
                <input
                  type="text"
                  value={driveFolderId}
                  onChange={(e) => setDriveFolderId(e.target.value)}
                  onBlur={() => {
                    const cleaned = extractDriveFolderId(driveFolderId);
                    if (cleaned) setDriveFolderId(cleaned);
                  }}
                  placeholder="วางลิงก์ https://drive.google.com/drive/folders/... หรือรหัสโฟลเดอร์"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 focus:outline-none focus:border-emerald-500 font-mono text-[11px]"
                />
                {driveFolderId && (
                  <p className="mt-1 text-[10.5px] font-sarabun text-slate-500">
                    Folder ID ที่ตรวจพบ:{' '}
                    <span className="font-mono font-bold text-emerald-700">
                      {extractDriveFolderId(driveFolderId) || 'รูปแบบไม่ถูกต้อง'}
                    </span>
                    {driveFolderName ? ` (${driveFolderName})` : ''}
                  </p>
                )}
              </div>

              <div>
                <label className="flex items-center gap-1.5 text-slate-700 font-bold mb-1 font-prompt">
                  <Code2 className="w-3.5 h-3.5 text-blue-600" />
                  <span>Google Apps Script Web App URL</span>
                </label>
                <input
                  type="url"
                  value={driveWebAppUrl}
                  onChange={(e) => setDriveWebAppUrl(e.target.value)}
                  placeholder="https://script.google.com/macros/s/XXXXXXXX/exec"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 focus:outline-none focus:border-emerald-500 font-mono text-[11px]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label className="flex items-center gap-1.5 text-slate-700 font-bold font-prompt">
                    <KeyRound className="w-3.5 h-3.5 text-amber-600" />
                    <span>รหัสความปลอดภัยอัปโหลด (Secret Token — ไม่บังคับ)</span>
                  </label>
                  <button
                    type="button"
                    onClick={handleGenerateDriveSecret}
                    className="text-[10.5px] font-bold text-blue-600 hover:text-blue-700 cursor-pointer font-prompt"
                  >
                    สุ่มรหัสอัตโนมัติ
                  </button>
                </div>
                <input
                  type="text"
                  value={driveSecret}
                  onChange={(e) => setDriveSecret(e.target.value)}
                  placeholder="เว้นว่างได้ หรือสุ่มรหัสเพื่อป้องกันผู้อื่นส่งไฟล์เข้าโฟลเดอร์"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 focus:outline-none focus:border-emerald-500 font-mono text-[11px]"
                />
                <p className="mt-1 text-[10.5px] font-sarabun text-emerald-700 flex items-center gap-1">
                  <Lock className="w-3 h-3 shrink-0" />
                  <span>จัดเก็บแยกในเอกสารเฉพาะผู้ใช้ที่ล็อกอิน (settings/drive_secrets) — ไม่เปิดเผยสาธารณะ</span>
                </p>
              </div>
            </div>

            {driveTestResult && (
              <div
                className={`p-3 rounded-2xl border text-[11.5px] font-sarabun ${
                  driveTestResult.ok
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-rose-50 border-rose-200 text-rose-800'
                }`}
              >
                {driveTestResult.ok ? (
                  <span>
                    เชื่อมต่อสำเร็จ! พบโฟลเดอร์ Google Drive:{' '}
                    <strong>{driveTestResult.folderName || driveTestResult.folderId}</strong>
                  </span>
                ) : (
                  <span>เชื่อมต่อไม่สำเร็จ: {driveTestResult.error}</span>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleCopyAppsScript}
                className="py-2 px-3 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                {copiedScript ? <CheckCheck className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedScript ? 'คัดลอกโค้ดแล้ว!' : 'คัดลอกโค้ด Apps Script (Code.gs)'}</span>
              </button>

              <button
                type="button"
                onClick={() => setShowScriptGuide((v) => !v)}
                className="py-2 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Code2 className="w-3.5 h-3.5" />
                <span>{showScriptGuide ? 'ซ่อนวิธีตั้งค่า' : 'ดูวิธีตั้งค่า 4 ขั้นตอน (3 นาที)'}</span>
              </button>
            </div>

            {showScriptGuide && (
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5 text-[11.5px] font-sarabun text-slate-700 leading-relaxed">
                <div className="font-bold text-slate-800 font-prompt text-xs">
                  ขั้นตอนเชื่อมต่อ Google Drive (ทำครั้งเดียว ฟรี 100%)
                </div>
                <ol className="list-decimal pl-5 space-y-1.5">
                  <li>
                    เปิด{' '}
                    <a
                      href="https://drive.google.com"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-600 font-bold underline inline-flex items-center gap-0.5"
                    >
                      Google Drive <ExternalLink className="w-3 h-3" />
                    </a>{' '}
                    สร้างโฟลเดอร์ใหม่ เช่น <strong>Silapa-Images</strong> แล้วคัดลอกลิงก์โฟลเดอร์มาวางในช่องด้านบน
                  </li>
                  <li>
                    กดปุ่ม <strong>“คัดลอกโค้ด Apps Script (Code.gs)”</strong> ด้านบน (ระบบจะใส่ Folder ID และ Secret Token ให้ในโค้ดอัตโนมัติ)
                  </li>
                  <li>
                    เปิด{' '}
                    <a
                      href="https://script.google.com"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-600 font-bold underline inline-flex items-center gap-0.5"
                    >
                      script.google.com <ExternalLink className="w-3 h-3" />
                    </a>{' '}
                    → กด <strong>โครงการใหม่ (New project)</strong> → ลบโค้ดเดิมออกแล้ววางโค้ดที่คัดลอกไว้ → กดบันทึก (Ctrl+S)
                  </li>
                  <li>
                    กด <strong>ทำให้ใช้งานได้ (Deploy)</strong> → <strong>การทำให้ใช้งานได้รายการใหม่</strong> → เลือกประเภท <strong>เว็บแอป (Web app)</strong> → ดำเนินการในฐานะ <strong>ฉัน (Me)</strong> → ผู้มีสิทธิ์เข้าถึง <strong>ทุกคน (Anyone)</strong> → กดยืนยันสิทธิ์ → คัดลอก URL ที่ลงท้ายด้วย <code>/exec</code> มาวางในช่องด้านบน แล้วกด <strong>ทดสอบการเชื่อมต่อ</strong> และ <strong>บันทึก</strong>
                  </li>
                </ol>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={handleTestDrive}
                disabled={isTestingDrive}
                className="py-2.5 px-4 rounded-xl bg-white hover:bg-emerald-50 text-emerald-700 border border-emerald-300 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 transition-colors"
              >
                {isTestingDrive ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                <span>{isTestingDrive ? 'กำลังทดสอบ...' : 'ทดสอบการเชื่อมต่อ'}</span>
              </button>

              <button
                type="submit"
                disabled={isSavingDrive}
                className="py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white font-bold text-xs shadow-sm flex items-center justify-center gap-1.5 cursor-pointer disabled:cursor-not-allowed transition-colors"
              >
                {isSavingDrive ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                <span>{isSavingDrive ? 'กำลังบันทึก...' : 'บันทึกการตั้งค่า Google Drive'}</span>
              </button>
            </div>
          </form>

          {/* Full Firestore Backup Card (1-Click JSON) */}
          <div className="glass-panel p-6 rounded-3xl space-y-3.5 text-xs border border-indigo-200/90 bg-white/95">
            <h3 className="font-bold text-slate-800 text-sm font-prompt border-b border-slate-100 pb-2 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Database className="w-4 h-4 text-indigo-600" />
                <span>สำรองฐานข้อมูลทั้งหมด (1-Click JSON Backup)</span>
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-bold font-prompt">
                Super Admin
              </span>
            </h3>

            <p className="text-[11.5px] text-slate-600 font-sarabun leading-relaxed">
              ดาวน์โหลดข้อมูลทั้งหมดใน Firestore เป็นไฟล์ <code>.json</code> สำหรับเก็บสำรองก่อนวันแข่งจริงหรือก่อนล้างข้อมูลปีการศึกษาถัดไป (ครอบคลุม โรงเรียน, รายการแข่งขัน, เครือข่าย, ผู้ใช้, ผู้สมัคร, คะแนน, ผลประกาศ, คณะกรรมการ, เกียรติบัตร, คำร้อง และการตั้งค่า — <strong>ไม่รวม Secret Token เพื่อความปลอดภัย</strong>)
            </p>

            {lastBackupInfo && (
              <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-[11px] font-sarabun text-emerald-800 space-y-0.5">
                <div className="font-bold font-prompt">สำรองข้อมูลล่าสุดเรียบร้อยแล้ว</div>
                <div>
                  ไฟล์: <span className="font-mono">{lastBackupInfo.fileName}</span> ({lastBackupInfo.sizeKB.toLocaleString()} KB)
                </div>
                <div>
                  รวม {lastBackupInfo.totalDocuments.toLocaleString()} เอกสาร • เมื่อ {lastBackupInfo.exportedAt}
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={handleExportFullBackup}
              disabled={isExportingBackup}
              className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 text-white font-bold text-xs shadow-sm flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed transition-colors"
            >
              {isExportingBackup ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              <span>
                {isExportingBackup
                  ? 'กำลังรวบรวมและสร้างไฟล์สำรอง...'
                  : 'ดาวน์โหลดไฟล์สำรองฐานข้อมูล (.json)'}
              </span>
            </button>
          </div>

          {/* Safe Test-Data Reset Card (Super Admin) */}
          <div className="glass-panel p-6 rounded-3xl space-y-3.5 text-xs border border-rose-200/90 bg-white/95">
            <h3 className="font-bold text-slate-800 text-sm font-prompt border-b border-rose-100 pb-2 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-600" />
                <span>ล้างข้อมูลทดสอบก่อนเปิดรับสมัครจริง</span>
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-bold font-prompt">
                ยืนยัน 2 ชั้น
              </span>
            </h3>

            <p className="text-[11.5px] text-slate-600 font-sarabun leading-relaxed">
              ล้างเฉพาะข้อมูลการทดลองระบบ (ผู้สมัคร, คะแนน, ผลประกาศ, คำร้อง, เกียรติบัตรที่ออกแล้ว) โดยจะ <strong>เก็บรายชื่อโรงเรียน, 18 กลุ่มเครือข่าย, รายการแข่งขัน, บัญชีผู้ใช้/แอดมิน, แม่แบบเกียรติบัตร และตั้งค่า Google Drive ไว้ครบทั้งหมด</strong>
            </p>

            <div className="space-y-2 p-3 rounded-2xl bg-slate-50 border border-slate-200/80">
              <label className="flex items-center gap-2 cursor-pointer text-slate-700 font-sarabun">
                <input
                  type="checkbox"
                  checked={resetCloseNetworks}
                  onChange={(e) => setResetCloseNetworks(e.target.checked)}
                  className="w-4 h-4 accent-rose-600 rounded cursor-pointer"
                />
                <span>ปิดทุกกลุ่มเครือข่ายที่เปิดทดลองกลับเป็นสถานะ “รอเปิด” ด้วย</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer text-slate-700 font-sarabun">
                <input
                  type="checkbox"
                  checked={resetIncludeCommittees}
                  onChange={(e) => setResetIncludeCommittees(e.target.checked)}
                  className="w-4 h-4 accent-rose-600 rounded cursor-pointer"
                />
                <span>ลบรายชื่อคณะกรรมการตัดสินทดสอบด้วย (ค่าเริ่มต้น: เก็บไว้)</span>
              </label>
            </div>

            {lastResetInfo && (
              <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-[11px] font-sarabun text-emerald-800">
                ล้างข้อมูลทดสอบล่าสุดแล้ว {lastResetInfo.totalDeleted.toLocaleString()} รายการ • เมื่อ {lastResetInfo.at}
              </div>
            )}

            <button
              type="button"
              onClick={handleClearTestData}
              disabled={isClearingTestData}
              className="w-full py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:bg-slate-300 text-white font-bold text-xs shadow-sm flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed transition-colors"
            >
              {isClearingTestData ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Trash2 className="w-3.5 h-3.5" />
              )}
              <span>
                {isClearingTestData
                  ? 'กำลังล้างข้อมูลทดสอบ...'
                  : 'ล้างข้อมูลทดสอบเพื่อเตรียมเปิดระบบจริง'}
              </span>
            </button>
          </div>

        </div>

      </div>
      )}

    </div>
  );
};

export default Admin;
