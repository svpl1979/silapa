import React, { useState } from 'react';
import { useAuth, ROLES } from '../context/AuthContext';
import { useCompetition } from '../context/CompetitionContext';
import { useToast } from '../context/ToastContext';
import { 
  UserPlus, Mail, Key, Building2, User, ArrowLeft, 
  CheckCircle2, AlertTriangle, Shield, School, Info
} from 'lucide-react';

const Register = ({ setCurrentPath }) => {
  const { register, allUsers } = useAuth();
  const { schools } = useCompetition();
  const { addToast } = useToast();

  const [form, setForm] = useState({
    displayName: '',
    email: '',
    password: '',
    schoolName: '',
    network: '',
  });

  const [isSuccess, setIsSuccess] = useState(false);

  // When a school is selected from the district list
  const handleSelectSchool = (schoolName) => {
    const selected = schools.find(s => s.name === schoolName);
    if (selected) {
      setForm(prev => ({
        ...prev,
        schoolName: selected.name,
        schoolId: selected.id,
        network: selected.network || '',
      }));
    } else {
      setForm(prev => ({ ...prev, schoolName: '', schoolId: '', network: '' }));
    }
  };

  // Check if an admin already registered for this school
  const existingAdmin = form.schoolName 
    ? allUsers.find(u => u.schoolName === form.schoolName && u.role === ROLES.SCHOOL_ADMIN)
    : null;

  const handleSubmit = (e) => {
    e.preventDefault();
    
    // Validation
    if (!form.displayName || !form.email || !form.password || !form.schoolName || !form.network) {
      addToast('กรุณากรอกข้อมูลและเลือกโรงเรียนให้ครบถ้วน', 'error');
      return;
    }

    if (existingAdmin && existingAdmin.status === 'active') {
      addToast('โรงเรียนนี้มีแอดมินที่ได้รับการอนุมัติแล้ว กรุณาติดต่อแอดมินเขตพื้นที่', 'error');
      return;
    }

    const res = register(form);
    
    if (res.success) {
      setIsSuccess(true);
    } else {
      addToast(res.message, 'error');
    }
  };

  if (isSuccess) {
    return (
      <div className="max-w-md mx-auto py-12">
        <div className="glass-panel p-8 rounded-3xl space-y-6 shadow-xl border border-emerald-200 bg-emerald-50/30 text-center">
          <div className="w-16 h-16 rounded-full bg-emerald-100 flex items-center justify-center mx-auto text-emerald-600">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <div className="space-y-2">
            <h2 className="text-2xl font-extrabold text-emerald-800 font-prompt">ลงทะเบียนสำเร็จ!</h2>
            <p className="text-slate-600 font-sarabun text-sm">
              บัญชีแอดมินโรงเรียน <strong>{form.schoolName}</strong> ถูกส่งเรียบร้อยแล้ว<br/>
              <span className="font-bold text-amber-600">ขณะนี้กำลังรอการอนุมัติ</span> จากแอดมินกลุ่มเครือข่าย หรือแอดมินเขตพื้นที่ฯ
            </p>
          </div>
          <button
            onClick={() => setCurrentPath('/login')}
            className="w-full py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold transition-all shadow-md cursor-pointer"
          >
            กลับไปหน้าเข้าสู่ระบบ
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto py-4">
      <button 
        onClick={() => setCurrentPath('/login')}
        className="flex items-center gap-2 text-slate-500 hover:text-blue-600 text-sm font-bold mb-4 transition-colors cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" /> กลับหน้าเข้าสู่ระบบ
      </button>

      <div className="rounded-[30px] bg-white p-6 sm:p-8 space-y-6 shadow-[0_24px_60px_-20px_rgba(15,44,103,0.18)] border border-slate-200/80">
        
        <div className="text-center space-y-2">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-blue-600 to-cyan-500 flex items-center justify-center text-white mx-auto shadow-md shadow-blue-500/20">
            <School className="w-8 h-8" />
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-800 font-prompt">สมัครแอดมินโรงเรียน</h2>
          <p className="text-sm text-slate-500 font-sarabun">
            สำหรับครูตัวแทนโรงเรียนเพื่อจัดการส่งนักเรียนเข้าแข่งขันงานศิลปหัตถกรรม
          </p>
        </div>

        {/* Policy Notice Box */}
        <div className="p-4 rounded-2xl bg-blue-50/80 border border-blue-200 text-sm text-blue-900 font-sarabun space-y-1.5">
          <div className="flex items-center gap-2 font-bold text-blue-800 text-sm sm:text-base">
            <Info className="w-5 h-5 text-blue-600 shrink-0" />
            <span>ข้อกำหนดการลงทะเบียนผู้ดูแลระบบ:</span>
          </div>
          <p className="text-xs sm:text-sm text-slate-600 pl-7 leading-relaxed">
            • <strong>แอดมินโรงเรียน:</strong> ต้องเลือกสังกัดจากรายชื่อโรงเรียนที่แอดมินเขตพื้นที่กำหนดไว้<br/>
            • <strong>แอดมินกลุ่มเครือข่าย:</strong> จะได้รับการแต่งตั้งและเพิ่มข้อมูลโดยแอดมินเขตพื้นที่การศึกษาโดยตรง (ไม่เปิดรับสมัครทั่วไป)
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-sm sm:text-base font-sarabun">
          
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-slate-800 block mb-1.5 font-bold text-sm">ชื่อ-นามสกุล ครูผู้ดูแลระบบ *</label>
              <div className="relative">
                <User className="w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={form.displayName}
                  onChange={(e) => setForm({...form, displayName: e.target.value})}
                  placeholder="เช่น ครูสมศรี เรียนดี"
                  className="w-full pl-11 pr-4 py-3 rounded-2xl bg-slate-50 border border-slate-200 text-slate-800 text-sm sm:text-base focus:outline-none focus:border-blue-500 focus:bg-white"
                  required
                />
              </div>
            </div>

            <div>
              <label className="text-slate-800 block mb-1.5 font-bold text-sm">อีเมลติดต่อ *</label>
              <div className="relative">
                <Mail className="w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({...form, email: e.target.value})}
                  placeholder="teacher@school.ac.th"
                  className="w-full pl-11 pr-4 py-3 rounded-2xl bg-slate-50 border border-slate-200 text-slate-800 text-sm sm:text-base focus:outline-none focus:border-blue-500 focus:bg-white"
                  required
                />
              </div>
            </div>
          </div>

          <div>
            <label className="text-slate-800 block mb-1.5 font-bold text-sm">รหัสผ่านสำหรับเข้าสู่ระบบ *</label>
            <div className="relative">
              <Key className="w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="password"
                value={form.password}
                onChange={(e) => setForm({...form, password: e.target.value})}
                placeholder="ตั้งรหัสผ่านอย่างน้อย 6 ตัวอักษร"
                className="w-full pl-11 pr-4 py-3 rounded-2xl bg-slate-50 border border-slate-200 text-slate-800 text-sm sm:text-base focus:outline-none focus:border-blue-500 focus:bg-white"
                required
                minLength={6}
              />
            </div>
          </div>

          <hr className="border-slate-100 my-2" />

          {/* School Selection from District Master List */}
          <div>
            <label className="text-slate-800 block mb-1.5 font-bold text-sm flex items-center justify-between">
              <span>เลือกสังกัดโรงเรียนของคุณ (ตามรายชื่อในเขตพื้นที่) *</span>
              <span className="text-xs text-blue-600 font-semibold">มีทั้งหมด {schools.length} โรงเรียน</span>
            </label>
            <div className="relative">
              <Building2 className="w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <select
                value={form.schoolName}
                onChange={(e) => handleSelectSchool(e.target.value)}
                className="w-full pl-11 pr-8 py-3 rounded-2xl bg-slate-50 border border-slate-200 text-slate-800 text-sm sm:text-base focus:outline-none focus:border-blue-500 focus:bg-white cursor-pointer"
                required
              >
                <option value="">-- กรุณาเลือกโรงเรียนที่สังกัด --</option>
                {schools.map(sch => (
                  <option key={sch.id || sch.name} value={sch.name}>
                    {sch.name} {sch.code ? `(${sch.code})` : ''} - {sch.network}
                  </option>
                ))}
              </select>
            </div>
            <p className="text-xs text-slate-500 mt-1.5 font-sarabun">
              * หากไม่พบรายชื่อโรงเรียนของคุณ กรุณาติดต่อแอดมินเขตพื้นที่การศึกษาเพื่อเพิ่มข้อมูลโรงเรียนเข้าสู่ระบบ
            </p>
          </div>

          {/* Auto-populated Network Cluster */}
          {form.schoolName && (
            <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <span className="text-xs text-slate-500 block">สังกัดกลุ่มเครือข่ายสถานศึกษา</span>
                <span className="font-bold text-slate-900 text-sm sm:text-base">{form.network || '-'}</span>
                {form.schoolId && (
                  <span className="text-xs text-blue-600 font-mono font-semibold block mt-0.5">
                    รหัสสถานศึกษา (schoolId): {form.schoolId}
                  </span>
                )}
              </div>
              <span className="px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-800 font-bold text-xs sm:text-sm border border-emerald-200 self-start sm:self-auto">
                ผูกกลุ่มเครือข่ายอัตโนมัติ
              </span>
            </div>
          )}

          {/* Existing Admin Warning if already registered */}
          {existingAdmin && (
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-xs sm:text-sm text-amber-900 space-y-1.5">
              <div className="flex items-center gap-2 font-bold text-amber-800 text-sm sm:text-base">
                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
                <span>แจ้งเตือน: โรงเรียนนี้มีผู้ลงทะเบียนเป็นแอดมินแล้ว</span>
              </div>
              <p className="text-xs sm:text-sm pl-7 text-amber-800 leading-relaxed">
                ผู้ลงทะเบียนเดิม: <strong>{existingAdmin.displayName}</strong> ({existingAdmin.email}) - สถานะ: {existingAdmin.status === 'active' ? 'อนุมัติแล้ว' : 'รอยืนยัน'}<br/>
                หากท่านเป็นครูโรงเรียนเดียวกัน สามารถประสานงานเพื่อใช้บัญชีร่วมกัน หรือติดต่อแอดมินเขตพื้นที่เพื่อขอเปลี่ยนแปลง
              </p>
            </div>
          )}

          <div className="pt-2">
            <button
              type="submit"
              disabled={existingAdmin && existingAdmin.status === 'active'}
              className={`w-full py-3.5 rounded-2xl text-white font-bold transition-all shadow-md text-base sm:text-lg cursor-pointer ${
                existingAdmin && existingAdmin.status === 'active'
                  ? 'bg-slate-400 cursor-not-allowed'
                  : 'bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-700 hover:to-cyan-600 shadow-blue-500/20'
              }`}
            >
              ส่งคำขอลงทะเบียนแอดมินโรงเรียน
            </button>
          </div>

        </form>
      </div>
    </div>
  );
};

export default Register;
