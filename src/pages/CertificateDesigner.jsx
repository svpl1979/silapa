import React, { useState, useEffect } from 'react';
import { useCompetition } from '../context/CompetitionContext';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';
import CertificateTemplate from '../components/CertificateTemplate';
import { Palette, Save, Lock } from 'lucide-react';

const CertificateDesigner = ({ setCurrentPath }) => {
  const { settings, updateSettings } = useCompetition();
  const { addToast } = useToast();
  const { can } = useAuth();

  const [title, setTitle] = useState(settings?.title || 'งานศิลปหัตถกรรมนักเรียน ครั้งที่ ๗๔');
  const [districtName, setDistrictName] = useState(settings?.districtName || 'สำนักงานเขตพื้นที่การศึกษาประถมศึกษา ยโสธร เขต ๑');
  const [chairmanName, setChairmanName] = useState(settings?.chairmanName || 'นายสมชาย ใจดี');
  const [chairmanPosition, setChairmanPosition] = useState(settings?.chairmanPosition || 'ผู้อำนวยการสำนักงานเขตพื้นที่การศึกษาประถมศึกษา');
  const [logoUrl, setLogoUrl] = useState(settings?.logoUrl || 'https://cdn-icons-png.flaticon.com/512/3135/3135715.png');
  const [signatureUrl, setSignatureUrl] = useState(settings?.signatureUrl || 'https://upload.wikimedia.org/wikipedia/commons/3/3a/Jon_Kirsch_Signature.png');

  useEffect(() => {
    if (!settings) return;
    if (settings.title) setTitle(settings.title);
    if (settings.districtName) setDistrictName(settings.districtName);
    if (settings.chairmanName) setChairmanName(settings.chairmanName);
    if (settings.chairmanPosition) setChairmanPosition(settings.chairmanPosition);
    if (settings.logoUrl) setLogoUrl(settings.logoUrl);
    if (settings.signatureUrl) setSignatureUrl(settings.signatureUrl);
  }, [settings]);

  if (!can('certificate_designer')) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-4">
        <Lock className="w-12 h-12 text-slate-300" />
        <h2 className="text-slate-600 font-bold font-prompt text-lg">ไม่มีสิทธิ์เข้าถึงหน้านี้</h2>
        <p className="text-slate-400 text-xs">เฉพาะแอดมินเขตพื้นที่ และแอดมินสูงสุด เท่านั้น</p>
        <button
          onClick={() => setCurrentPath && setCurrentPath('/')}
          className="px-5 py-2 rounded-full bg-blue-600 text-white text-xs font-bold cursor-pointer"
        >
          กลับหน้าแรก
        </button>
      </div>
    );
  }

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      await updateSettings({
        title,
        districtName,
        chairmanName,
        chairmanPosition,
        logoUrl,
        signatureUrl,
      });
      addToast('บันทึกแม่แบบเกียรติบัตรเรียบร้อยแล้ว', 'success');
    } catch (e) {
      addToast('เกิดข้อผิดพลาดในการบันทึกแม่แบบ', 'error');
    }
  };

  return (
    <div className="space-y-8 py-4">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div className="flex items-center gap-3.5">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-fuchsia-500 via-rose-500 to-pink-500 text-white shadow-md shadow-fuchsia-500/25 flex items-center justify-center shrink-0">
            <Palette className="w-7 h-7" />
          </div>
          <div>
            <div className="flex items-center gap-2 text-fuchsia-600 text-sm font-bold uppercase tracking-wider mb-0.5">
              <span>Visual Certificate Designer</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 font-prompt">ออกแบบและปรับแต่งเกียรติบัตร</h1>
            <p className="text-slate-600 text-sm sm:text-base font-sarabun mt-0.5">
              ปรับแต่งข้อความ โลโก้ ลายเซ็นผู้บริหาร และตำแหน่งในแม่แบบเกียรติบัตร
            </p>
          </div>
        </div>

        <button
          onClick={handleSave}
          className="px-6 py-3 rounded-full bg-gradient-to-r from-blue-600 to-sky-600 hover:from-blue-700 hover:to-sky-700 text-white font-bold text-sm sm:text-base shadow-md shadow-blue-500/20 flex items-center gap-2 cursor-pointer transition-all self-start sm:self-auto"
        >
          <Save className="w-5 h-5" />
          <span>บันทึกการตั้งค่าเกียรติบัตร</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Controls Column */}
        <form onSubmit={handleSave} className="glass-panel p-6 rounded-3xl border border-slate-200 space-y-4 text-sm sm:text-base font-sarabun bg-white/95 shadow-md">
          <h3 className="font-bold text-blue-700 text-base sm:text-lg font-prompt border-b border-slate-100 pb-2.5">
            ข้อมูลการแสดงผลในเกียรติบัตร
          </h3>

          <div>
            <label className="text-slate-800 block mb-1.5 font-bold text-sm">ชื่อโครงการ / งานแข่งขัน</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 text-sm sm:text-base focus:outline-none focus:border-blue-500 font-sarabun"
            />
          </div>

          <div>
            <label className="text-slate-800 block mb-1.5 font-bold text-sm">ชื่อหน่วยงาน / เขตพื้นที่การศึกษา</label>
            <input
              type="text"
              value={districtName}
              onChange={(e) => setDistrictName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 text-sm sm:text-base focus:outline-none focus:border-blue-500 font-sarabun"
            />
          </div>

          <div>
            <label className="text-slate-800 block mb-1.5 font-bold text-sm">ชื่อ-นามสกุล ประธานผู้ออกเกียรติบัตร</label>
            <input
              type="text"
              value={chairmanName}
              onChange={(e) => setChairmanName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 text-sm sm:text-base focus:outline-none focus:border-blue-500 font-sarabun"
            />
          </div>

          <div>
            <label className="text-slate-800 block mb-1.5 font-bold text-sm">ตำแหน่งประธานผู้ออกเกียรติบัตร</label>
            <input
              type="text"
              value={chairmanPosition}
              onChange={(e) => setChairmanPosition(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 text-sm sm:text-base focus:outline-none focus:border-blue-500 font-sarabun"
            />
          </div>

          <div>
            <label className="text-slate-800 block mb-1.5 font-bold text-sm">URL โลโก้ตราสัญลักษณ์</label>
            <input
              type="text"
              value={logoUrl}
              onChange={(e) => setLogoUrl(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 font-mono text-xs sm:text-sm focus:outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label className="text-slate-800 block mb-1.5 font-bold text-sm">URL รูปภาพลายเซ็นดิจิทัล (PNG พื้นหลังใส)</label>
            <input
              type="text"
              value={signatureUrl}
              onChange={(e) => setSignatureUrl(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 font-mono text-xs sm:text-sm focus:outline-none focus:border-blue-500"
            />
          </div>

          <div className="pt-3">
            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm sm:text-base shadow-md cursor-pointer transition-colors"
            >
              อัปเดตตัวอย่างด้านขวา
            </button>
          </div>
        </form>

        {/* Live Preview Column */}
        <div className="lg:col-span-2 glass-panel p-6 rounded-3xl border border-blue-200 flex items-center justify-center overflow-x-auto bg-white/80 shadow-md">
          <div className="transform scale-[0.65] sm:scale-[0.75] origin-top my-[-100px] sm:my-[-50px]">
            <CertificateTemplate
              studentName="เด็กชายศิลปิน พรรณนา"
              schoolName="โรงเรียนอนุบาลยโสธร"
              network="กลุ่มเมืองยโสธร ๑"
              competitionName="การแข่งขันวาดภาพระบายสี ระดับชั้น ป.๑ - ป.๓"
              awardLevel="เหรียญทอง"
              certNumber="SILAPA-69-DEMO-001"
              settings={{
                title,
                districtName,
                chairmanName,
                chairmanPosition,
                logoUrl,
                signatureUrl,
              }}
            />
          </div>
        </div>

      </div>

    </div>
  );
};

export default CertificateDesigner;
