import React, { useState, useMemo, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useAuth } from '../context/AuthContext';
import { useCompetition } from '../context/CompetitionContext';
import { useToast } from '../context/ToastContext';
import {
  uploadTeamAvatar,
  normalizeDriveImageUrl,
  deleteStorageAsset,
  isGoogleDriveImageUrl,
} from '../firebase/storageService';
import emblemImg from '../assets/emblem.webp';
import aboutHeroBg from '../assets/about-hero-bg.webp';
import {
  ABOUT_TEAM_GROUPS,
  buildMemberContacts,
  cloneDefaultAboutTeam,
  getEffectiveAboutTeam,
  getMemberBadgeText,
  getThaiInitials,
  findMatchingUserPhoto,
} from '../data/aboutTeamData';
import {
  ArrowLeft,
  Award,
  Camera,
  CheckCircle2,
  Code2,
  Crown,
  GraduationCap,
  Mail,
  MessageCircle,
  Pencil,
  Phone,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Settings,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';

const GROUP_THEME = {
  developer: {
    Icon: Code2,
    sectionBadge: 'bg-blue-50/90 text-blue-700 border-blue-200/80',
    iconWrap: 'bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-blue-500/25',
    avatarRing: 'from-blue-500 via-indigo-500 to-sky-400',
    avatarBg: 'from-blue-600 to-indigo-700',
    dutyBadge: 'bg-blue-50/85 text-blue-700 border-blue-200/80',
    cardGlow: 'hover:border-blue-200/90 hover:shadow-blue-900/15',
  },
  district_admin: {
    Icon: ShieldCheck,
    sectionBadge: 'bg-emerald-50/90 text-emerald-700 border-emerald-200/80',
    iconWrap: 'bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-emerald-500/25',
    avatarRing: 'from-emerald-500 via-teal-500 to-cyan-400',
    avatarBg: 'from-emerald-600 to-teal-700',
    dutyBadge: 'bg-emerald-50/85 text-emerald-700 border-emerald-200/80',
    cardGlow: 'hover:border-emerald-200/90 hover:shadow-emerald-900/15',
  },
  advisor: {
    Icon: GraduationCap,
    sectionBadge: 'bg-amber-50/90 text-amber-800 border-amber-200/80',
    iconWrap: 'bg-gradient-to-br from-amber-500 to-orange-500 text-white shadow-amber-500/25',
    avatarRing: 'from-amber-400 via-orange-500 to-yellow-500',
    avatarBg: 'from-amber-500 to-orange-600',
    dutyBadge: 'bg-amber-50/85 text-amber-800 border-amber-200/80',
    cardGlow: 'hover:border-amber-200/90 hover:shadow-amber-900/15',
  },
};

const MemberCard = ({ member, theme, isSuperAdmin, onEdit, onDelete }) => {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [member.photoUrl]);

  const hasValidPhoto = Boolean(member.photoUrl) && !imgError;
  const initials = getThaiInitials(member.name);
  const badgeText = getMemberBadgeText(member);
  const contacts = buildMemberContacts(member);
  const displayDuty =
    typeof member?.leadLabel === 'string'
      ? String(member.duty || '').trim()
      : String(member.duty || '').replace(/\s*\(หัวหน้า\)\s*/g, '').trim();

  return (
    <div
      className={`group relative bg-white/60 hover:bg-white/78 backdrop-blur-xl rounded-4xl border border-white/80 ring-1 ring-inset ring-white/60 shadow-[0_12px_36px_-12px_rgba(15,44,103,0.14)] hover:shadow-[0_20px_48px_-12px_rgba(15,44,103,0.22)] hover:-translate-y-1 transition-all duration-300 overflow-hidden flex flex-col items-center text-center px-5 pt-7 pb-6 ${theme.cardGlow}`}
    >

      {/* Super Admin Quick Action Controls */}
      {isSuperAdmin && (
        <div className="absolute top-3.5 right-3 flex items-center gap-1 z-10">
          <button
            type="button"
            onClick={() => onEdit(member)}
            title="แก้ไขข้อมูลและรูปภาพ"
            className="p-1.5 rounded-full bg-slate-100/90 hover:bg-blue-600 text-slate-600 hover:text-white transition-colors shadow-xs cursor-pointer"
          >
            <Pencil className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(member)}
            title="ลบรายชื่อ"
            className="p-1.5 rounded-full bg-slate-100/90 hover:bg-rose-600 text-slate-500 hover:text-white transition-colors shadow-xs cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Circular Avatar with Gradient Ring */}
      <div className="relative mb-4">
        <div
          className={`w-24 h-24 sm:w-28 sm:h-28 rounded-full p-1 bg-gradient-to-br ${theme.avatarRing} shadow-lg transition-transform duration-300 group-hover:scale-[1.03]`}
        >
          <div className="w-full h-full rounded-full bg-white p-0.5 overflow-hidden flex items-center justify-center">
            {hasValidPhoto ? (
              <img
                src={normalizeDriveImageUrl(member.photoUrl, 512)}
                alt={member.name}
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="w-full h-full rounded-full object-cover"
              />
            ) : (
              <div
                className={`w-full h-full rounded-full bg-gradient-to-br ${theme.avatarBg} flex items-center justify-center text-white font-prompt font-extrabold text-2xl sm:text-3xl tracking-wide select-none`}
              >
                {initials}
              </div>
            )}
          </div>
        </div>

        {/* Super Admin avatar quick photo edit trigger */}
        {isSuperAdmin && (
          <button
            type="button"
            onClick={() => onEdit(member)}
            title="เปลี่ยนรูปประจำตัว"
            className="absolute -bottom-1 -right-1 w-8 h-8 rounded-full bg-white border border-slate-200 shadow-md flex items-center justify-center text-slate-600 hover:text-blue-600 hover:border-blue-300 transition-colors cursor-pointer"
          >
            <Camera className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Highlight / Role Crown Badge */}
      {badgeText && (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 mb-2 rounded-full text-[11px] font-bold font-prompt bg-gradient-to-r from-amber-100 to-yellow-100 text-amber-800 border border-amber-300/80 shadow-2xs">
          <Crown className="w-3 h-3 text-amber-600" />
          <span>{badgeText}</span>
        </span>
      )}

      {/* Name */}
      <h3 className="text-base sm:text-lg font-extrabold font-prompt text-slate-800 leading-snug">
        {member.name}
      </h3>

      {/* School / Position */}
      {member.position && (
        <p className="mt-1 text-xs sm:text-sm text-slate-600 font-trirong leading-relaxed">
          {member.position}
        </p>
      )}

      {/* Duty pill & optional public contact links */}
      {(displayDuty || contacts.length > 0 || (isSuperAdmin && member.linkedEmail)) && (
        <div className="mt-3 pt-2.5 border-t border-white/60 w-full flex flex-col items-center gap-2">
          {displayDuty && (
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold font-prompt border ${theme.dutyBadge}`}
            >
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>{displayDuty}</span>
            </span>
          )}

          {contacts.length > 0 && (
            <div className="flex flex-wrap items-center justify-center gap-1.5 w-full">
              {contacts.map((item) => {
                if (item.type === 'phone') {
                  return (
                    <a
                      key={`phone-${item.label}`}
                      href={item.href || undefined}
                      title={`โทร ${item.label}`}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold font-prompt bg-sky-50/85 hover:bg-sky-100 text-sky-700 border border-sky-200/80 transition-colors max-w-full"
                    >
                      <Phone className="w-3 h-3 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </a>
                  );
                }
                if (item.type === 'line') {
                  const lineDisplay = /^https?:\/\//i.test(item.label)
                    ? 'ติดต่อทาง Line'
                    : `Line: ${item.label}`;
                  return (
                    <a
                      key={`line-${item.label}`}
                      href={item.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={`Line: ${item.label}`}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold font-prompt bg-emerald-50/85 hover:bg-emerald-100 text-emerald-700 border border-emerald-200/80 transition-colors max-w-full"
                    >
                      <MessageCircle className="w-3 h-3 shrink-0" />
                      <span className="truncate">{lineDisplay}</span>
                    </a>
                  );
                }
                return (
                  <a
                    key={`email-${item.label}`}
                    href={item.href}
                    title={`อีเมล ${item.label}`}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold font-prompt bg-indigo-50/85 hover:bg-indigo-100 text-indigo-700 border border-indigo-200/80 transition-colors max-w-full"
                  >
                    <Mail className="w-3 h-3 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </a>
                );
              })}
            </div>
          )}

          {/* Subtle linked Gmail indicator visible only to Super Admin when not duplicated in contactEmail */}
          {isSuperAdmin &&
            member.linkedEmail &&
            member.linkedEmail.toLowerCase() !== String(member.contactEmail || '').trim().toLowerCase() && (
              <span className="inline-flex items-center gap-1 text-[11px] text-slate-400 font-prompt max-w-full truncate">
                <Mail className="w-3 h-3 shrink-0" />
                <span className="truncate">ผูกภาพ: {member.linkedEmail}</span>
              </span>
            )}
        </div>
      )}
    </div>
  );
};

const About = ({ setCurrentPath }) => {
  const { isSuperAdmin, allUsers } = useAuth();
  const { settings, updateSettings } = useCompetition();
  const { addToast, confirmDialog } = useToast();

  const teamMembers = useMemo(() => getEffectiveAboutTeam(settings), [settings]);

  const [editingMember, setEditingMember] = useState(null);
  const [isNewMember, setIsNewMember] = useState(false);
  const [formState, setFormState] = useState({
    id: '',
    group: 'developer',
    name: '',
    position: '',
    duty: '',
    isLead: false,
    leadLabel: '',
    linkedEmail: '',
    contactEmail: '',
    lineId: '',
    phone: '',
    photoUrl: '',
  });
  const [previewImgError, setPreviewImgError] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isSyncingPhotos, setIsSyncingPhotos] = useState(false);
  const fileInputRef = useRef(null);

  const systemTitle =
    settings?.competitionName || 'การแข่งขันศิลปหัตถกรรมนักเรียน ครั้งที่ 74';
  const organizationTitle =
    settings?.organizationName ||
    'สำนักงานเขตพื้นที่การศึกษาประถมศึกษายโสธร เขต 1';

  // Close edit modal on Escape
  useEffect(() => {
    if (!editingMember) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !isSaving) {
        setEditingMember(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [editingMember, isSaving]);

  useEffect(() => {
    setPreviewImgError(false);
  }, [formState.photoUrl]);

  // Pre-index users with email or Gmail for Super Admin dropdown
  const linkableUsers = useMemo(() => {
    if (!isSuperAdmin || !Array.isArray(allUsers)) return [];
    return allUsers
      .filter((u) => (u?.linkedGmail || u?.email || '').includes('@'))
      .slice()
      .sort((a, b) => {
        const aHasPhoto = a?.googlePhotoURL || a?.photoURL ? 1 : 0;
        const bHasPhoto = b?.googlePhotoURL || b?.photoURL ? 1 : 0;
        if (bHasPhoto !== aHasPhoto) return bHasPhoto - aHasPhoto;
        return String(a?.displayName || '').localeCompare(String(b?.displayName || ''), 'th');
      });
  }, [isSuperAdmin, allUsers]);

  const openAddModal = () => {
    setIsNewMember(true);
    setEditingMember({ id: 'new' });
    setFormState({
      id: `member-${Date.now()}`,
      group: 'developer',
      name: '',
      position: '',
      duty: 'พัฒนาระบบ',
      isLead: false,
      leadLabel: '',
      linkedEmail: '',
      contactEmail: '',
      lineId: '',
      phone: '',
      photoUrl: '',
    });
  };

  const openEditModal = (member) => {
    const cleanDuty =
      typeof member?.leadLabel === 'string'
        ? member.duty || ''
        : String(member.duty || '').replace(/\s*\(หัวหน้า\)\s*/g, '').trim();
    const initialBadge = getMemberBadgeText(member);
    setIsNewMember(false);
    setEditingMember(member);
    setFormState({
      id: member.id || `member-${Date.now()}`,
      group: member.group || 'developer',
      name: member.name || '',
      position: member.position || '',
      duty: cleanDuty,
      isLead: Boolean(initialBadge),
      leadLabel: initialBadge,
      linkedEmail: member.linkedEmail || '',
      contactEmail: member.contactEmail || '',
      lineId: member.lineId || '',
      phone: member.phone || '',
      photoUrl: member.photoUrl || '',
    });
  };

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const { url, mode } = await uploadTeamAvatar(file, { memberId: formState.id });
      setFormState((prev) => ({ ...prev, photoUrl: url }));
      addToast(
        mode === 'google_drive'
          ? 'อัปโหลดรูปภาพขึ้น Google Drive เรียบร้อยแล้ว กดบันทึกเพื่อยืนยัน'
          : 'อัปโหลดและปรับขนาดรูปภาพเรียบร้อยแล้ว กดบันทึกเพื่อยืนยัน',
        'success'
      );
    } catch (err) {
      addToast(err?.message || 'ไม่สามารถอ่านไฟล์รูปภาพได้', 'error');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handlePullPhotoFromEmail = () => {
    const match = findMatchingUserPhoto(
      { name: formState.name, linkedEmail: formState.linkedEmail },
      allUsers
    );
    if (!match?.photoUrl) {
      addToast(
        formState.linkedEmail
          ? `ไม่พบรูปโปรไฟล์ Google ของบัญชี ${formState.linkedEmail} ในระบบ (ผู้ใช้อาจยังไม่เคยเข้าสู่ระบบด้วย Gmail)`
          : 'กรุณากรอกอีเมล หรือเลือกบัญชีผู้ใช้ในระบบก่อนดึงรูปภาพ',
        'warning'
      );
      return;
    }
    setFormState((prev) => ({
      ...prev,
      photoUrl: match.photoUrl,
      linkedEmail: prev.linkedEmail || match.matchedEmail || '',
    }));
    addToast('ดึงรูปโปรไฟล์จากบัญชี Gmail เรียบร้อยแล้ว กดบันทึกเพื่อแสดงผลสาธารณะ', 'success');
  };

  const handleSelectLinkedUser = (uid) => {
    if (!uid) return;
    const found = linkableUsers.find((u) => u.uid === uid || u.id === uid);
    if (!found) return;
    const email = found.linkedGmail || found.email || '';
    const photo = found.googlePhotoURL || found.photoURL || '';
    setFormState((prev) => ({
      ...prev,
      linkedEmail: email,
      photoUrl: photo || prev.photoUrl,
    }));
    if (photo) {
      addToast(`เลือกบัญชี ${found.displayName || email} และดึงรูปโปรไฟล์แล้ว`, 'success');
    } else {
      addToast(
        `เลือกบัญชี ${found.displayName || email} แล้ว (บัญชีนี้ยังไม่มีรูปโปรไฟล์ Google)`,
        'info'
      );
    }
  };

  const handleSaveMember = async (e) => {
    e.preventDefault();
    const cleanName = formState.name.trim();
    if (!cleanName) {
      addToast('กรุณาระบุชื่อ-นามสกุล', 'warning');
      return;
    }

    const cleanBadge = (formState.leadLabel || '').trim();
    const nextEntry = {
      id: formState.id || `member-${Date.now()}`,
      group: formState.group || 'developer',
      name: cleanName,
      position: formState.position.trim(),
      duty: formState.duty.trim(),
      isLead: Boolean(cleanBadge),
      leadLabel: cleanBadge,
      linkedEmail: formState.linkedEmail.trim(),
      contactEmail: (formState.contactEmail || '').trim(),
      lineId: (formState.lineId || '').trim(),
      phone: (formState.phone || '').trim(),
      photoUrl: normalizeDriveImageUrl((formState.photoUrl || '').trim(), 512),
    };

    const prevPhotoUrl = !isNewMember ? editingMember?.photoUrl || '' : '';
    const nextTeam = isNewMember
      ? [...teamMembers, nextEntry]
      : teamMembers.map((m) => (m.id === editingMember.id ? nextEntry : m));

    setIsSaving(true);
    try {
      await updateSettings({ aboutTeam: nextTeam });
      if (prevPhotoUrl && prevPhotoUrl !== nextEntry.photoUrl && isGoogleDriveImageUrl(prevPhotoUrl)) {
        deleteStorageAsset(prevPhotoUrl).catch(() => {});
      }
      addToast('บันทึกข้อมูลทีมงานเรียบร้อยแล้ว', 'success');
      setEditingMember(null);
    } catch {
      addToast('เกิดข้อผิดพลาดในการบันทึกข้อมูลทีมงาน', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteMember = async (member) => {
    const ok = await confirmDialog({
      title: 'ลบรายชื่อคณะทำงาน',
      message: `ต้องการลบ "${member.name}" ออกจากหน้าเกี่ยวกับระบบหรือไม่?`,
      confirmText: 'ยืนยันลบ',
      cancelText: 'ยกเลิก',
      variant: 'danger',
    });
    if (!ok) return;

    const filtered = teamMembers.filter((m) => m.id !== member.id);
    try {
      await updateSettings({ aboutTeam: filtered });
      if (member?.photoUrl && isGoogleDriveImageUrl(member.photoUrl)) {
        deleteStorageAsset(member.photoUrl).catch(() => {});
      }
      addToast(`ลบ "${member.name}" เรียบร้อยแล้ว`, 'success');
    } catch {
      addToast('ไม่สามารถลบรายชื่อได้ กรุณาลองใหม่อีกครั้ง', 'error');
    }
  };

  const handleAutoPullAllPhotos = async () => {
    if (!Array.isArray(allUsers) || allUsers.length === 0) {
      addToast('ยังไม่มีข้อมูลบัญชีผู้ใช้ในระบบสำหรับดึงรูปภาพ', 'info');
      return;
    }
    setIsSyncingPhotos(true);
    try {
      let updatedCount = 0;
      const nextTeam = teamMembers.map((m) => {
        const match = findMatchingUserPhoto(m, allUsers);
        if (match?.photoUrl && match.photoUrl !== m.photoUrl) {
          updatedCount += 1;
          return {
            ...m,
            photoUrl: match.photoUrl,
            linkedEmail: m.linkedEmail || match.matchedEmail || '',
          };
        }
        return m;
      });

      if (updatedCount === 0) {
        addToast(
          'ไม่พบรูปโปรไฟล์ Google ใหม่ที่ตรงกับชื่อหรืออีเมลของทีมงาน (สามารถกดแก้ไขรายบุคคลเพื่อเลือกบัญชีหรืออัปโหลดรูปได้)',
          'info'
        );
        return;
      }

      await updateSettings({ aboutTeam: nextTeam });
      addToast(`ดึงรูปจากบัญชี Gmail อัตโนมัติสำเร็จ ${updatedCount} รายการ`, 'success');
    } catch {
      addToast('เกิดข้อผิดพลาดในการอัปเดตรูปภาพอัตโนมัติ', 'error');
    } finally {
      setIsSyncingPhotos(false);
    }
  };

  const handleResetToDefault = async () => {
    const ok = await confirmDialog({
      title: 'รีเซ็ตรายชื่อคณะทำงานเป็นค่าเริ่มต้น',
      message:
        'ระบบจะคืนค่ารายชื่อทีมพัฒนาระบบ แอดมินเขตพื้นที่ และที่ปรึกษาระบบ 10 ท่านตามเอกสารคณะทำงาน (รูปภาพที่อัปโหลดเองจะถูกเคลียร์)',
      confirmText: 'รีเซ็ตค่าเริ่มต้น',
      cancelText: 'ยกเลิก',
      variant: 'warning',
    });
    if (!ok) return;

    try {
      await updateSettings({ aboutTeam: cloneDefaultAboutTeam() });
      addToast('คืนค่ารายชื่อคณะทำงานเริ่มต้นเรียบร้อยแล้ว', 'success');
    } catch {
      addToast('ไม่สามารถรีเซ็ตข้อมูลได้ กรุณาลองใหม่อีกครั้ง', 'error');
    }
  };

  return (
    <div className="space-y-8 sm:space-y-10 pb-10 font-trirong">
      {/* ========================================================= */}
      {/* HERO: SYSTEM OVERVIEW HEADER                              */}
      {/* ========================================================= */}
      <section className="relative overflow-hidden rounded-4xl text-white border border-sky-200/80 shadow-[0_20px_50px_-15px_rgba(2,132,199,0.34)] px-6 py-8 sm:px-10 sm:py-10">
        {/* Full-bleed custom Thai orchid & gold wave background artwork */}
        <img
          src={aboutHeroBg}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 w-full h-full object-cover object-bottom select-none"
        />
        {/* Subtle readability scrim on the left side behind white title text */}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0B5ED7]/30 via-[#0284C7]/12 to-transparent" />

        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-6 min-w-0">
            {/* Circular gold-rimmed emblem matching reference */}
            <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full p-[3.5px] bg-gradient-to-br from-[#FDE68A] via-[#D97706] to-[#FEF08A] shadow-[0_8px_24px_rgba(15,44,103,0.32)] shrink-0">
              <div className="w-full h-full rounded-full bg-white p-2 flex items-center justify-center ring-1 ring-white/80">
                <img
                  src={emblemImg}
                  alt="ตราสัญลักษณ์งานศิลปหัตถกรรมนักเรียน"
                  className="w-full h-full object-contain"
                />
              </div>
            </div>

            <div className="min-w-0 flex-1">
              <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#0A58CA]/65 backdrop-blur-sm border border-white/65 text-xs sm:text-sm font-bold text-white shadow-xs mb-2.5">
                <Settings className="w-3.5 h-3.5 text-white shrink-0" />
                <span className="h-3.5 w-px bg-white/45" aria-hidden="true" />
                <span>เกี่ยวกับระบบและทีมพัฒนา</span>
              </div>
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight leading-snug text-white drop-shadow-[0_2px_8px_rgba(12,74,110,0.45)]">
                {systemTitle}
              </h1>
              <div className="my-2 h-[1.5px] w-full max-w-xl bg-gradient-to-r from-white/80 via-white/45 to-transparent rounded-full" />
              <p className="text-sm sm:text-base lg:text-lg font-semibold text-white/95 drop-shadow-[0_1px_4px_rgba(12,74,110,0.35)]">
                {organizationTitle}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setCurrentPath('/')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white/95 hover:bg-white text-[#0369A1] hover:text-[#075985] border-2 border-[#38BDF8]/80 ring-2 ring-white/50 shadow-[0_8px_22px_rgba(3,105,161,0.28)] hover:-translate-y-0.5 text-xs sm:text-sm font-extrabold transition-all cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>กลับหน้าหลัก</span>
            </button>
          </div>
        </div>
      </section>

      {/* ========================================================= */}
      {/* SUPER ADMIN MANAGEMENT BAR                                */}
      {/* ========================================================= */}
      {isSuperAdmin && (
        <section className="rounded-4xl bg-amber-50/70 backdrop-blur-xl border border-white/80 ring-1 ring-inset ring-amber-200/60 shadow-[0_10px_30px_-12px_rgba(180,83,9,0.15)] px-4 py-3.5 sm:px-6 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shadow-xs shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-extrabold font-prompt text-amber-900">
                โหมดจัดการสำหรับแอดมินสูงสุด (Super Admin)
              </p>
              <p className="text-xs text-amber-700/90">
                สามารถแก้ไขชื่อ-สกุล อัปโหลดรูปประจำตัว หรือดึงรูปจากบัญชี Gmail ที่ผูกไว้ได้โดยตรง
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={openAddModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold font-prompt shadow-xs transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>เพิ่มรายชื่อ</span>
            </button>
            <button
              type="button"
              onClick={handleAutoPullAllPhotos}
              disabled={isSyncingPhotos}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold font-prompt shadow-xs transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncingPhotos ? 'animate-spin' : ''}`} />
              <span>ดึงรูปจากบัญชี Gmail อัตโนมัติ</span>
            </button>
            <button
              type="button"
              onClick={handleResetToDefault}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white hover:bg-amber-100 text-amber-800 border border-amber-300 text-xs font-bold font-prompt transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>รีเซ็ตค่าเริ่มต้น</span>
            </button>
          </div>
        </section>
      )}

      {/* ========================================================= */}
      {/* 3 ORDERED TEAM SECTIONS:                                  */}
      {/* 1) ทีมพัฒนาระบบ -> 2) แอดมินเขตพื้นที่ -> 3) ที่ปรึกษาระบบ   */}
      {/* ========================================================= */}
      <div className="space-y-9 sm:space-y-11">
        {ABOUT_TEAM_GROUPS.map((groupMeta, idx) => {
          const theme = GROUP_THEME[groupMeta.id] || GROUP_THEME.developer;
          const GroupIcon = theme.Icon;
          const membersInGroup = teamMembers.filter((m) => m.group === groupMeta.id);

          return (
            <section key={groupMeta.id} className="space-y-4 sm:space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-200/80">
                <div className="flex items-center gap-3">
                  <div
                    className={`w-11 h-11 rounded-2xl flex items-center justify-center shadow-md shrink-0 ${theme.iconWrap}`}
                  >
                    <GroupIcon className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-lg sm:text-xl font-extrabold font-prompt text-slate-800">
                        {groupMeta.label}
                      </h2>
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold font-prompt border ${theme.sectionBadge}`}
                      >
                        {membersInGroup.length} ท่าน
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-slate-500 font-trirong">
                      {groupMeta.subtitle}
                    </p>
                  </div>
                </div>
                <span className="text-xs font-bold font-prompt text-slate-400 hidden sm:inline-block">
                  หมวด {idx + 1} / {ABOUT_TEAM_GROUPS.length}
                </span>
              </div>

              {membersInGroup.length === 0 ? (
                <div className="rounded-4xl border border-dashed border-white/80 bg-white/60 backdrop-blur-xl ring-1 ring-inset ring-white/60 py-8 px-4 text-center text-sm text-slate-500 font-prompt">
                  ยังไม่มีรายชื่อในหมวด "{groupMeta.label}"
                </div>
              ) : (
                <div className={`grid ${groupMeta.gridClass} gap-4 sm:gap-5`}>
                  {membersInGroup.map((member) => (
                    <MemberCard
                      key={member.id || member.name}
                      member={member}
                      theme={theme}
                      isSuperAdmin={isSuperAdmin}
                      onEdit={openEditModal}
                      onDelete={handleDeleteMember}
                    />
                  ))}
                </div>
              )}
            </section>
          );
        })}
      </div>

      {/* ========================================================= */}
      {/* SUPER ADMIN EDIT / ADD MEMBER MODAL                       */}
      {/* ========================================================= */}
      {editingMember &&
        isSuperAdmin &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[1200] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
            onClick={(e) => {
              if (e.target === e.currentTarget && !isSaving) setEditingMember(null);
            }}
          >
            <div className="relative w-full max-w-lg rounded-4xl bg-white/88 backdrop-blur-2xl shadow-2xl border border-white/80 ring-1 ring-inset ring-white/60 overflow-hidden max-h-[92vh] flex flex-col font-trirong">
              {/* Modal Header */}
              <div className="px-6 py-4 bg-gradient-to-r from-[#0F2C67] to-[#1D4ED8] text-white flex items-center justify-between shrink-0">
                <div className="flex items-center gap-2.5">
                  <Award className="w-5 h-5 text-amber-300" />
                  <h3 className="text-base sm:text-lg font-extrabold font-prompt">
                    {isNewMember ? 'เพิ่มรายชื่อคณะทำงาน' : 'แก้ไขข้อมูล & รูปภาพทีมงาน'}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => !isSaving && setEditingMember(null)}
                  className="p-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Modal Form Body */}
              <form onSubmit={handleSaveMember} className="p-6 space-y-5 overflow-y-auto">
                {/* Circular Avatar Preview + Photo Controls */}
                <div className="flex flex-col sm:flex-row items-center gap-5 p-4 rounded-2xl bg-slate-50 border border-slate-200/80">
                  <div className="w-24 h-24 rounded-full p-1 bg-gradient-to-br from-blue-500 to-indigo-600 shadow-md shrink-0">
                    <div className="w-full h-full rounded-full bg-white p-0.5 overflow-hidden flex items-center justify-center">
                      {formState.photoUrl && !previewImgError ? (
                        <img
                          src={formState.photoUrl}
                          alt={formState.name || 'ตัวอย่างรูปภาพ'}
                          referrerPolicy="no-referrer"
                          onError={() => setPreviewImgError(true)}
                          className="w-full h-full rounded-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full rounded-full bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center text-white font-prompt font-extrabold text-2xl">
                          {getThaiInitials(formState.name)}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex-1 w-full space-y-2.5 text-center sm:text-left">
                    <p className="text-xs font-bold font-prompt text-slate-700">
                      รูปประจำตัววงกลม
                    </p>
                    <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handlePhotoUpload}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold font-prompt shadow-xs transition-colors cursor-pointer"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>อัปโหลดรูปภาพ</span>
                      </button>
                      {formState.photoUrl && (
                        <button
                          type="button"
                          onClick={() => setFormState((prev) => ({ ...prev, photoUrl: '' }))}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold font-prompt transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>ลบรูปภาพ</span>
                        </button>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500">
                      รองรับไฟล์ภาพ (ย่อขนาดอัตโนมัติ) หรือดึงรูปจากบัญชี Gmail ที่ผูกไว้ด้านล่าง
                    </p>
                  </div>
                </div>

                {/* Gmail Photo Pull Section */}
                <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200/80 space-y-3">
                  <div className="flex items-center gap-2 text-xs font-extrabold font-prompt text-emerald-900">
                    <Mail className="w-4 h-4 text-emerald-600" />
                    <span>ดึงรูปจากเมลที่ผูกไว้ในระบบ (Gmail)</span>
                  </div>

                  {linkableUsers.length > 0 && (
                    <div>
                      <label className="block text-[11px] font-bold font-prompt text-slate-600 mb-1">
                        เลือกจากบัญชีผู้ใช้ในระบบ
                      </label>
                      <select
                        value=""
                        onChange={(e) => handleSelectLinkedUser(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-emerald-200 bg-white text-xs sm:text-sm text-slate-800 font-prompt focus:outline-none focus:ring-2 focus:ring-emerald-400"
                      >
                        <option value="">-- เลือกบัญชีเพื่อผูกอีเมลและดึงรูปโปรไฟล์ --</option>
                        {linkableUsers.map((u) => {
                          const em = u.linkedGmail || u.email || '';
                          const hasPic = Boolean(u.googlePhotoURL || u.photoURL);
                          return (
                            <option key={u.uid || u.id || em} value={u.uid || u.id}>
                              {u.displayName || em} ({em}) {hasPic ? '✓ มีรูป Google' : '• ยังไม่มีรูป'}
                            </option>
                          );
                        })}
                      </select>
                    </div>
                  )}

                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="email"
                      value={formState.linkedEmail}
                      onChange={(e) =>
                        setFormState((prev) => ({ ...prev, linkedEmail: e.target.value }))
                      }
                      placeholder="เช่น example@gmail.com"
                      className="flex-1 px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm text-slate-800 font-prompt focus:outline-none focus:ring-2 focus:ring-emerald-400"
                    />
                    <button
                      type="button"
                      onClick={handlePullPhotoFromEmail}
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold font-prompt shadow-xs transition-colors shrink-0 cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>ดึงรูปจากเมลนี้</span>
                    </button>
                  </div>
                </div>

                {/* Member Details */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold font-prompt text-slate-700 mb-1">
                      ชื่อ-นามสกุล <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={formState.name}
                      onChange={(e) =>
                        setFormState((prev) => ({ ...prev, name: e.target.value }))
                      }
                      placeholder="เช่น นายศิวพล ลันละนา"
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm text-slate-800 font-prompt focus:outline-none focus:ring-2 focus:ring-blue-400"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold font-prompt text-slate-700 mb-1">
                      หมวดหมู่ / ลำดับการแสดงผล
                    </label>
                    <select
                      value={formState.group}
                      onChange={(e) =>
                        setFormState((prev) => ({ ...prev, group: e.target.value }))
                      }
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm text-slate-800 font-prompt focus:outline-none focus:ring-2 focus:ring-blue-400"
                    >
                      {ABOUT_TEAM_GROUPS.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold font-prompt text-slate-700 mb-1">
                      หน้าที่ในระบบ
                    </label>
                    <input
                      type="text"
                      value={formState.duty}
                      onChange={(e) =>
                        setFormState((prev) => ({ ...prev, duty: e.target.value }))
                      }
                      placeholder="เช่น พัฒนาระบบ / แอดมินเขตพื้นที่"
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm text-slate-800 font-prompt focus:outline-none focus:ring-2 focus:ring-blue-400"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold font-prompt text-slate-700 mb-1">
                      ตำแหน่ง / สังกัดโรงเรียน
                    </label>
                    <input
                      type="text"
                      value={formState.position}
                      onChange={(e) =>
                        setFormState((prev) => ({ ...prev, position: e.target.value }))
                      }
                      placeholder="เช่น ครู รร.บ้านน้ำคำน้อย"
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm text-slate-800 font-prompt focus:outline-none focus:ring-2 focus:ring-blue-400"
                    />
                  </div>

                  <div className="sm:col-span-2 space-y-2">
                    <label className="block text-xs font-bold font-prompt text-slate-700">
                      ป้ายกำกับพิเศษเหนือชื่อ (กำหนดเองได้ • เว้นว่างหากไม่แสดง)
                    </label>
                    <div className="relative">
                      <Crown className="w-4 h-4 text-amber-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={formState.leadLabel}
                        onChange={(e) =>
                          setFormState((prev) => ({
                            ...prev,
                            leadLabel: e.target.value,
                            isLead: Boolean(e.target.value.trim()),
                          }))
                        }
                        placeholder="เช่น หัวหน้าทีมพัฒนา, ผู้ประสานงานหลัก, ที่ปรึกษากิตติมศักดิ์"
                        className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-slate-300 text-sm text-slate-800 font-prompt focus:outline-none focus:ring-2 focus:ring-amber-400"
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {['หัวหน้าทีมพัฒนา', 'ผู้ประสานงานหลัก', 'ที่ปรึกษากิตติมศักดิ์'].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() =>
                            setFormState((prev) => ({
                              ...prev,
                              leadLabel: preset,
                              isLead: true,
                            }))
                          }
                          className={`px-2.5 py-1 rounded-full text-[11px] font-bold font-prompt border transition-colors cursor-pointer ${
                            formState.leadLabel.trim() === preset
                              ? 'bg-amber-100 text-amber-900 border-amber-300'
                              : 'bg-slate-50 hover:bg-amber-50 text-slate-600 border-slate-200'
                          }`}
                        >
                          {preset}
                        </button>
                      ))}
                      {formState.leadLabel && (
                        <button
                          type="button"
                          onClick={() =>
                            setFormState((prev) => ({
                              ...prev,
                              leadLabel: '',
                              isLead: false,
                            }))
                          }
                          className="px-2.5 py-1 rounded-full text-[11px] font-bold font-prompt bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 transition-colors cursor-pointer"
                        >
                          ไม่แสดงป้าย
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Optional Contact Channels Section */}
                <div className="p-4 rounded-2xl bg-sky-50/70 border border-sky-200/80 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-extrabold font-prompt text-sky-900">
                      <Phone className="w-4 h-4 text-sky-600" />
                      <span>ช่องทางติดต่อบนการ์ด (ไม่บังคับ)</span>
                    </div>
                    <span className="text-[11px] text-sky-700/80 font-prompt">
                      เว้นว่างหากไม่ต้องการแสดง
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold font-prompt text-slate-600 mb-1">
                        เบอร์โทรศัพท์
                      </label>
                      <div className="relative">
                        <Phone className="w-3.5 h-3.5 text-sky-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="tel"
                          value={formState.phone}
                          onChange={(e) =>
                            setFormState((prev) => ({ ...prev, phone: e.target.value }))
                          }
                          placeholder="เช่น 081-234-5678"
                          className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm text-slate-800 font-prompt focus:outline-none focus:ring-2 focus:ring-sky-400"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold font-prompt text-slate-600 mb-1">
                        Line ID / ลิงก์ Line
                      </label>
                      <div className="relative">
                        <MessageCircle className="w-3.5 h-3.5 text-emerald-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          value={formState.lineId}
                          onChange={(e) =>
                            setFormState((prev) => ({ ...prev, lineId: e.target.value }))
                          }
                          placeholder="เช่น mylineid หรือ @official"
                          className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm text-slate-800 font-prompt focus:outline-none focus:ring-2 focus:ring-emerald-400"
                        />
                      </div>
                    </div>

                    <div className="sm:col-span-2">
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <label className="block text-[11px] font-bold font-prompt text-slate-600">
                          อีเมลสำหรับติดต่อสาธารณะ
                        </label>
                        {formState.linkedEmail &&
                          formState.linkedEmail.trim() !== formState.contactEmail.trim() && (
                            <button
                              type="button"
                              onClick={() =>
                                setFormState((prev) => ({
                                  ...prev,
                                  contactEmail: prev.linkedEmail.trim(),
                                }))
                              }
                              className="text-[11px] font-bold font-prompt text-sky-700 hover:text-sky-900 underline cursor-pointer"
                            >
                              ใช้เมลที่ผูกไว้
                            </button>
                          )}
                      </div>
                      <div className="relative">
                        <Mail className="w-3.5 h-3.5 text-indigo-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="email"
                          value={formState.contactEmail}
                          onChange={(e) =>
                            setFormState((prev) => ({ ...prev, contactEmail: e.target.value }))
                          }
                          placeholder="เช่น contact@example.com"
                          className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm text-slate-800 font-prompt focus:outline-none focus:ring-2 focus:ring-indigo-400"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Modal Footer */}
                <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => setEditingMember(null)}
                    className="px-4 py-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs sm:text-sm font-bold font-prompt transition-colors cursor-pointer"
                  >
                    ยกเลิก
                  </button>
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 disabled:opacity-60 text-white text-xs sm:text-sm font-bold font-prompt shadow-md shadow-blue-500/20 transition-all cursor-pointer"
                  >
                    <Save className="w-4 h-4" />
                    <span>{isSaving ? 'กำลังบันทึก...' : 'บันทึกข้อมูล'}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};

export default About;
