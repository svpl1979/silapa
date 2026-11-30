import React from 'react';
import { QRCodeSVG } from 'qrcode.react';

const CertificateTemplate = ({
  studentName = 'นาย/นางสาว/เด็กชาย ตัวอย่าง นามสมมุติ',
  schoolName = 'โรงเรียนอนุบาลประถมศึกษา',
  network = 'กลุ่มเมืองยโสธร ๑',
  competitionName = 'การแข่งขันวาดภาพระบายสี ระดับชั้น ป.๑ - ป.๓',
  awardLevel = 'เหรียญทอง',
  certNumber = 'SILAPA-69-ART01-001',
  settings = {},
  qrUrl = '',
  templateId = 'cert-print-area'
}) => {
  const verifyLink = qrUrl || `${window.location.origin}/verify?cert=${certNumber}`;

  return (
    <div
      id={templateId}
      className="w-[1050px] h-[742px] bg-white text-slate-900 relative p-8 flex flex-col justify-between shadow-2xl font-sarabun overflow-hidden select-none"
      style={{
        backgroundImage: 'radial-gradient(circle at center, #ffffff 0%, #fcfbfa 100%)',
      }}
    >
      {/* Outer Decorative Gold Border */}
      <div className="absolute inset-4 border-[6px] border-amber-600/80 rounded-xl pointer-events-none" />
      <div className="absolute inset-6 border-2 border-amber-500/40 rounded-lg pointer-events-none" />
      
      {/* Corner Ornaments */}
      <div className="absolute top-7 left-7 w-12 h-12 border-t-4 border-l-4 border-amber-600 rounded-tl-lg pointer-events-none" />
      <div className="absolute top-7 right-7 w-12 h-12 border-t-4 border-r-4 border-amber-600 rounded-tr-lg pointer-events-none" />
      <div className="absolute bottom-7 left-7 w-12 h-12 border-b-4 border-l-4 border-amber-600 rounded-bl-lg pointer-events-none" />
      <div className="absolute bottom-7 right-7 w-12 h-12 border-b-4 border-r-4 border-amber-600 rounded-br-lg pointer-events-none" />

      {/* Background Watermark Pattern */}
      <div className="absolute inset-0 flex items-center justify-center opacity-[0.03] pointer-events-none">
        <img
          src={settings.logoUrl || "https://cdn-icons-png.flaticon.com/512/3135/3135715.png"}
          alt="Watermark"
          className="w-96 h-96 object-contain"
        />
      </div>

      {/* Header Section */}
      <div className="relative z-10 text-center pt-6">
        <div className="flex items-center justify-center gap-4 mb-3">
          <img
            src={settings.logoUrl || "https://cdn-icons-png.flaticon.com/512/3135/3135715.png"}
            alt="Logo"
            className="w-20 h-20 object-contain drop-shadow-md"
          />
        </div>
        
        <h2 className="text-sm font-semibold text-amber-800 tracking-wider">
          {settings.districtName || 'สำนักงานเขตพื้นที่การศึกษาประถมศึกษา ยโสธร เขต ๑'}
        </h2>
        <h1 className="text-3xl font-extrabold text-amber-950 mt-1 font-prompt tracking-wide">
          เกียรติบัตรฉบับนี้ให้ไว้เพื่อแสดงว่า
        </h1>
      </div>

      {/* Recipient Section */}
      <div className="relative z-10 text-center my-auto py-2">
        <h3 className="text-3xl font-bold text-amber-700 font-prompt mb-3 border-b-2 border-amber-500/30 inline-block px-8 py-1">
          {studentName}
        </h3>
        
        <p className="text-lg text-slate-700 font-medium">
          {schoolName} ({network})
        </p>

        <p className="text-base text-slate-600 mt-4">
          ได้เข้าร่วมและได้รับรางวัล <span className="text-2xl font-extrabold text-amber-600 px-3 py-0.5 rounded-md bg-amber-50 font-prompt border border-amber-200">{awardLevel}</span>
        </p>
        
        <p className="text-xl font-semibold text-slate-900 mt-3 max-w-2xl mx-auto leading-relaxed">
          {competitionName}
        </p>

        <p className="text-sm text-slate-500 mt-3">
          {settings.title || 'งานศิลปหัตถกรรมนักเรียน ครั้งที่ ๗๔ ประจำปีการศึกษา ๒๕๖๙'}
        </p>
        <p className="text-xs text-slate-500 mt-1">
          {settings.eventDate || 'ระหว่างวันที่ ๑๕ - ๑๗ พฤศจิกายน พ.ศ. ๒๕๖๙'}
        </p>
      </div>

      {/* Footer / Signatures Section */}
      <div className="relative z-10 flex items-end justify-between px-8 pb-4">
        
        {/* QR Code Verification */}
        <div className="flex items-center gap-3 bg-slate-50 p-2.5 rounded-xl border border-amber-200">
          <QRCodeSVG value={verifyLink} size={64} level="M" />
          <div className="text-[10px] text-slate-600 text-left font-mono">
            <p className="font-bold text-amber-800 text-[11px]">สแกนตรวจสอบ</p>
            <p className="text-slate-500">เลขที่: {certNumber}</p>
            <p className="text-[9px] text-slate-400">ระบบเกียรติบัตรดิจิทัล</p>
          </div>
        </div>

        {/* Chairman Signature */}
        <div className="text-center">
          <div className="h-16 flex items-end justify-center mb-1">
            <img
              src={settings.signatureUrl || "https://upload.wikimedia.org/wikipedia/commons/3/3a/Jon_Kirsch_Signature.png"}
              alt="Signature"
              className="h-14 object-contain"
            />
          </div>
          <p className="text-sm font-bold text-slate-900 font-prompt">
            ({settings.chairmanName || 'นายสมชาย ใจดี'})
          </p>
          <p className="text-xs text-slate-600">
            {settings.chairmanPosition || 'ผู้อำนวยการสำนักงานเขตพื้นที่การศึกษาประถมศึกษา'}
          </p>
        </div>

      </div>

    </div>
  );
};

export default CertificateTemplate;
