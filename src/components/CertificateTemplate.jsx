import React, { useState, useEffect } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { getCertTheme } from '../utils/certificateThemes';

const DEFAULT_LOGO_URL = 'https://cdn-icons-png.flaticon.com/512/3135/3135715.png';
const DEFAULT_SIG_URL = 'https://upload.wikimedia.org/wikipedia/commons/3/3a/Jon_Kirsch_Signature.png';

const CertificateTemplate = ({
  studentName = 'นาย/นางสาว/เด็กชาย ตัวอย่าง นามสมมุติ',
  schoolName = 'โรงเรียนอนุบาลประถมศึกษา',
  network = 'กลุ่มเมืองยโสธร ๑',
  competitionName = 'การแข่งขันวาดภาพระบายสี ระดับชั้น ป.๑ - ป.๓',
  awardLevel = 'เหรียญทอง',
  certNumber = 'SILAPA-69-ART01-001',
  settings = {},
  qrUrl = '',
  templateId = 'cert-print-area',
}) => {
  const verifyLink = qrUrl || `${window.location.origin}/verify?cert=${certNumber}`;
  const theme = getCertTheme(settings?.themeKey);
  const borderStyle = settings?.borderStyle || 'ornate';
  const showWatermark = settings?.showWatermark !== false;

  const orgHeading =
    settings?.organizationName ||
    settings?.districtName ||
    'สำนักงานเขตพื้นที่การศึกษาประถมศึกษา ยโสธร เขต ๑';
  const subtitle = settings?.subtitle || '';
  const headingText = settings?.headingText || 'เกียรติบัตรฉบับนี้ให้ไว้เพื่อแสดงว่า';
  const projectTitle =
    settings?.title || 'งานศิลปหัตถกรรมนักเรียน ครั้งที่ ๗๔ ประจำปีการศึกษา ๒๕๖๙';
  const eventDateText =
    settings?.eventDate || 'ระหว่างวันที่ ๑๕ - ๑๗ พฤศจิกายน พ.ศ. ๒๕๖๙';
  const chairmanName = settings?.chairmanName || 'นายสมชาย ใจดี';
  const chairmanPosition =
    settings?.chairmanPosition || 'ผู้อำนวยการสำนักงานเขตพื้นที่การศึกษาประถมศึกษา';

  const logoSrc = settings?.logoUrl || DEFAULT_LOGO_URL;
  const sigSrc = settings?.signatureUrl || DEFAULT_SIG_URL;
  const bgImageSrc = settings?.backgroundImageUrl || '';

  const [logoFailed, setLogoFailed] = useState(false);
  const [sigFailed, setSigFailed] = useState(false);
  const [bgFailed, setBgFailed] = useState(false);

  useEffect(() => {
    setLogoFailed(false);
  }, [logoSrc]);

  useEffect(() => {
    setSigFailed(false);
  }, [sigSrc]);

  useEffect(() => {
    setBgFailed(false);
  }, [bgImageSrc]);

  return (
    <div
      id={templateId}
      className="w-[1050px] h-[742px] bg-white text-slate-900 relative p-8 flex flex-col justify-between shadow-2xl font-sarabun overflow-hidden select-none"
      style={{
        backgroundImage: theme.bgGradient,
        color: '#0f172a',
      }}
    >
      {/* Optional Custom Background Image (e.g., Canva design) */}
      {bgImageSrc && !bgFailed && (
        <img
          src={bgImageSrc}
          alt=""
          aria-hidden="true"
          crossOrigin="anonymous"
          referrerPolicy="no-referrer"
          onError={() => setBgFailed(true)}
          className="absolute inset-0 w-full h-full object-cover pointer-events-none"
        />
      )}

      {/* Decorative Borders & Ornaments */}
      {(borderStyle === 'ornate' || borderStyle === 'classic') && (
        <>
          <div
            className="absolute inset-4 border-[6px] rounded-xl pointer-events-none"
            style={{ borderColor: theme.borderOuter }}
          />
          <div
            className="absolute inset-6 border-2 rounded-lg pointer-events-none"
            style={{ borderColor: theme.borderInner, opacity: 0.55 }}
          />
        </>
      )}

      {borderStyle === 'ornate' && (
        <>
          <div
            className="absolute top-7 left-7 w-12 h-12 border-t-4 border-l-4 rounded-tl-lg pointer-events-none"
            style={{ borderColor: theme.cornerColor }}
          />
          <div
            className="absolute top-7 right-7 w-12 h-12 border-t-4 border-r-4 rounded-tr-lg pointer-events-none"
            style={{ borderColor: theme.cornerColor }}
          />
          <div
            className="absolute bottom-7 left-7 w-12 h-12 border-b-4 border-l-4 rounded-bl-lg pointer-events-none"
            style={{ borderColor: theme.cornerColor }}
          />
          <div
            className="absolute bottom-7 right-7 w-12 h-12 border-b-4 border-r-4 rounded-br-lg pointer-events-none"
            style={{ borderColor: theme.cornerColor }}
          />
        </>
      )}

      {borderStyle === 'modern' && (
        <>
          <div
            className="absolute top-0 left-0 right-0 h-3 pointer-events-none"
            style={{ backgroundImage: theme.barGradient }}
          />
          <div
            className="absolute bottom-0 left-0 right-0 h-3 pointer-events-none"
            style={{ backgroundImage: theme.barGradient }}
          />
          <div
            className="absolute inset-6 border rounded-xl pointer-events-none"
            style={{ borderColor: theme.borderInner, opacity: 0.45 }}
          />
        </>
      )}

      {/* Background Watermark Pattern */}
      {showWatermark && logoSrc && !logoFailed && (
        <div className="absolute inset-0 flex items-center justify-center opacity-[0.04] pointer-events-none">
          <img
            src={logoSrc}
            alt="Watermark"
            crossOrigin="anonymous"
            referrerPolicy="no-referrer"
            className="w-96 h-96 object-contain"
          />
        </div>
      )}

      {/* Header Section */}
      <div className="relative z-10 text-center pt-5">
        {logoSrc && !logoFailed && (
          <div className="flex items-center justify-center gap-4 mb-2.5">
            <img
              src={logoSrc}
              alt="Logo"
              crossOrigin="anonymous"
              referrerPolicy="no-referrer"
              onError={() => setLogoFailed(true)}
              className="w-20 h-20 object-contain drop-shadow-md"
            />
          </div>
        )}

        <h2
          className="text-base font-bold tracking-wide font-prompt"
          style={{ color: theme.subtitleColor }}
        >
          {orgHeading}
        </h2>
        {subtitle && (
          <p className="text-xs font-medium mt-0.5" style={{ color: '#475569' }}>
            {subtitle}
          </p>
        )}
        <h1
          className="text-3xl font-extrabold mt-1 font-prompt tracking-wide"
          style={{ color: theme.headingColor }}
        >
          {headingText}
        </h1>
      </div>

      {/* Recipient Section */}
      <div className="relative z-10 text-center my-auto py-2">
        <h3
          className="text-3xl font-bold font-prompt mb-2.5 border-b-2 inline-block px-8 py-1"
          style={{
            color: theme.recipientColor,
            borderBottomColor: theme.borderInner,
          }}
        >
          {studentName}
        </h3>

        <p className="text-lg font-medium" style={{ color: '#334155' }}>
          {schoolName} ({network})
        </p>

        <p className="text-base mt-4" style={{ color: '#475569' }}>
          ได้เข้าร่วมและได้รับรางวัล{' '}
          <span
            className="text-2xl font-extrabold px-3 py-0.5 rounded-md font-prompt border"
            style={{
              backgroundColor: theme.badgeBg,
              borderColor: theme.badgeBorder,
              color: theme.badgeText,
            }}
          >
            {awardLevel}
          </span>
        </p>

        <p
          className="text-xl font-semibold mt-3 max-w-2xl mx-auto leading-relaxed"
          style={{ color: '#0f172a' }}
        >
          {competitionName}
        </p>

        <p className="text-sm mt-3 font-medium" style={{ color: '#475569' }}>
          {projectTitle}
        </p>
        <p className="text-xs mt-1" style={{ color: '#64748b' }}>
          {eventDateText}
        </p>
      </div>

      {/* Footer / Signatures Section */}
      <div className="relative z-10 flex items-end justify-between px-8 pb-4">
        {/* QR Code Verification */}
        <div
          className="flex items-center gap-3 p-2.5 rounded-xl border"
          style={{
            backgroundColor: 'rgba(248, 250, 252, 0.92)',
            borderColor: theme.badgeBorder,
          }}
        >
          <QRCodeSVG value={verifyLink} size={64} level="M" />
          <div className="text-[10px] text-left font-mono" style={{ color: '#475569' }}>
            <p className="font-bold text-[11px]" style={{ color: theme.subtitleColor }}>
              สแกนตรวจสอบ
            </p>
            <p style={{ color: '#64748b' }}>เลขที่: {certNumber}</p>
            <p className="text-[9px]" style={{ color: '#94a3b8' }}>
              ระบบเกียรติบัตรดิจิทัล
            </p>
          </div>
        </div>

        {/* Chairman Signature */}
        <div className="text-center max-w-[360px]">
          <div className="h-16 flex items-end justify-center mb-1">
            {sigSrc && !sigFailed && (
              <img
                src={sigSrc}
                alt="Signature"
                crossOrigin="anonymous"
                referrerPolicy="no-referrer"
                onError={() => setSigFailed(true)}
                className="h-14 object-contain"
              />
            )}
          </div>
          <p className="text-sm font-bold font-prompt" style={{ color: '#0f172a' }}>
            ({chairmanName})
          </p>
          <p className="text-xs leading-snug" style={{ color: '#475569' }}>
            {chairmanPosition}
          </p>
        </div>
      </div>
    </div>
  );
};

export default CertificateTemplate;
