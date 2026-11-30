import React, { useState, useMemo } from 'react';
import { useCompetition } from '../context/CompetitionContext';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';
import { 
  Award, Trophy, Plus, Search, Filter, CheckCircle2, 
  Trash2, Printer, Edit3, X, Save, Building2, Lock, RotateCcw
} from 'lucide-react';

const Results = ({ setCurrentPath }) => {
  const {
    results, networkResults, participants,
    saveResult, updateResult, deleteResult,
    updateNetworkResult, deleteNetworkResult,
    systemLocks, toggleSystemLock
  } = useCompetition();
  const { addToast } = useToast();
  const { canManageAll, roleMeta } = useAuth();

  const [stageView, setStageView] = useState('district'); // 'district' | 'network'
  const [search, setSearch] = useState('');
  const [awardFilter, setAwardFilter] = useState('ALL');
  
  // Modal State for Record Score
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedPartId, setSelectedPartId] = useState('');
  const [scoreInput, setScoreInput] = useState('');
  const [rankInput, setRankInput] = useState('1');
  const [isRepInput, setIsRepInput] = useState(false);

  // Modal State for Edit Score
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingResultId, setEditingResultId] = useState(null);
  const [editScoreInput, setEditScoreInput] = useState('');
  const [editRankInput, setEditRankInput] = useState('1');
  const [editIsRepInput, setEditIsRepInput] = useState(false);
  const [editingTargetName, setEditingTargetName] = useState('');

  const activeResults = stageView === 'network' ? networkResults : results;

  const filteredResults = useMemo(() => {
    return activeResults.filter(r => {
      const matchText = ((r.studentName || '') + ' ' + (r.schoolName || '') + ' ' + (r.competitionName || '') + ' ' + (r.certNumber || '') + ' ' + (r.network || '')).toLowerCase().includes(search.toLowerCase());
      const matchAward = awardFilter === 'ALL' || r.awardLevel === awardFilter;
      return matchText && matchAward;
    });
  }, [activeResults, search, awardFilter]);

  const handleOpenScoreModal = () => {
    if (participants.length === 0) {
      addToast('ยังไม่มีรายชื่อผู้เข้าแข่งขันในระบบ', 'error');
      return;
    }
    setSelectedPartId(participants[0]?.id || '');
    setScoreInput('');
    setRankInput('1');
    setIsRepInput(false);
    setIsModalOpen(true);
  };

  const handleSaveScore = async (e) => {
    e.preventDefault();
    const scoreNum = parseFloat(scoreInput);
    if (isNaN(scoreNum) || scoreNum < 0 || scoreNum > 100) {
      addToast('กรุณาระบุคะแนนระหว่าง 0 ถึง 100', 'error');
      return;
    }

    const part = participants.find(p => p.id === selectedPartId);
    if (!part) return;

    try {
      await saveResult({
        participantId: part.id,
        competitionId: part.competitionId,
        competitionName: part.competitionName,
        studentName: part.studentName,
        schoolName: part.schoolName,
        network: part.network,
        teacherName: part.teacherName,
        score: scoreNum,
        rank: parseInt(rankInput) || 1,
        isRepresentative: isRepInput,
      });

      addToast('บันทึกผลการแข่งขันและออกเลขเกียรติบัตรเรียบร้อย!', 'success');
      setIsModalOpen(false);
    } catch (err) {
      addToast('เกิดข้อผิดพลาดในการบันทึกผล', 'error');
    }
  };

  const handleOpenEditModal = (r) => {
    setEditingResultId(r.id);
    setEditScoreInput(String(r.score ?? ''));
    setEditRankInput(String(r.rank ?? '1'));
    setEditIsRepInput(stageView === 'network' ? !!r.isSelectedForDistrict : !!r.isRepresentative);
    setEditingTargetName(`${r.studentName} (${r.competitionName})`);
    setIsEditModalOpen(true);
  };

  const handleSaveEditScore = async (e) => {
    e.preventDefault();
    const scoreNum = parseFloat(editScoreInput);
    if (isNaN(scoreNum) || scoreNum < 0 || scoreNum > 100) {
      addToast('กรุณาระบุคะแนนระหว่าง 0 ถึง 100', 'error');
      return;
    }

    try {
      if (stageView === 'network') {
        await updateNetworkResult(editingResultId, {
          score: scoreNum,
          rank: parseInt(editRankInput) || 1,
          isSelectedForDistrict: editIsRepInput,
        });
      } else {
        await updateResult(editingResultId, {
          score: scoreNum,
          rank: parseInt(editRankInput) || 1,
          isRepresentative: editIsRepInput,
        });
      }

      addToast('แก้ไขผลคะแนนและอันดับเรียบร้อยแล้ว', 'success');
      setIsEditModalOpen(false);
    } catch (err) {
      addToast('เกิดข้อผิดพลาดในการแก้ไขผลการแข่งขัน', 'error');
    }
  };

  const handleDeleteResult = async (id) => {
    if (window.confirm('คุณต้องการลบผลการแข่งขันนี้ใช่หรือไม่?')) {
      try {
        if (stageView === 'network') {
          await deleteNetworkResult(id);
        } else {
          await deleteResult(id);
        }
        addToast('ลบผลการแข่งขันแล้ว', 'info');
      } catch (err) {
        addToast('เกิดข้อผิดพลาดในการลบผลการแข่งขัน', 'error');
      }
    }
  };

  // District Admin (Tier 3) and Super Admin (Tier 4) can edit results across both district and network stages
  const canEdit = canManageAll;
  const isAdminOverride = (roleMeta?.tier ?? 0) >= 2;
  const isResultsOpen = Boolean(systemLocks?.allowViewResults);
  const isResultsLocked = !isResultsOpen && !isAdminOverride;
  const isDistrictScoringClosed = systemLocks && !systemLocks.allowDistrictScoring;

  return (
    <div className="space-y-5 py-2">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div className="flex items-center gap-3.5">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-amber-400 via-orange-500 to-yellow-500 text-white shadow-md shadow-amber-500/25 flex items-center justify-center shrink-0">
            <Award className="w-7 h-7" />
          </div>
          <div>
            <div className="flex items-center gap-2 text-blue-600 text-sm font-bold uppercase tracking-wider mb-0.5 flex-wrap">
              <span>Official Competition Results</span>
              {canManageAll && (
                <span className="px-2.5 py-0.5 rounded-full text-xs bg-blue-100 text-blue-700 font-bold border border-blue-200">
                  สิทธิ์แอดมิน: เพิ่ม/ลบ/แก้ไขผลได้
                </span>
              )}
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-800 font-prompt">ประกาศผลการแข่งขัน & เกียรติบัตร</h1>
            <p className="text-slate-600 text-sm sm:text-base mt-0.5 font-sarabun">
              เหรียญทอง (80-100) | เหรียญเงิน (70-79) | เหรียญทองแดง (60-69) ({filteredResults.length} รายการ)
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {isAdminOverride && (
            <button
              type="button"
              onClick={() => setCurrentPath('/my-tasks')}
              className="px-4 py-2.5 rounded-full bg-purple-600 hover:bg-purple-700 text-white text-xs sm:text-sm font-bold font-prompt shadow-sm flex items-center gap-1.5 cursor-pointer transition-all"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>ตรวจ / ยืนยันผลคะแนน</span>
            </button>
          )}
          {isAdminOverride && (
            <button
              type="button"
              onClick={async () => {
                try {
                  const nextVal = !isResultsOpen;
                  await toggleSystemLock('allowViewResults', nextVal);
                  addToast(
                    nextVal ? 'เปิดระบบดูผลการแข่งขันแล้ว' : 'ปิดระบบดูผลการแข่งขันไว้ชั่วคราวแล้ว',
                    nextVal ? 'success' : 'info'
                  );
                } catch {
                  addToast('เกิดข้อผิดพลาดในการเปลี่ยนสถานะ', 'error');
                }
              }}
              className={`px-4 py-2.5 rounded-full text-xs sm:text-sm font-bold font-prompt border shadow-xs flex items-center gap-1.5 transition-all cursor-pointer ${
                isResultsOpen
                  ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200'
                  : 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-300'
              }`}
            >
              {isResultsOpen ? <CheckCircle2 className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
              <span>{isResultsOpen ? 'เปิดให้ดูผลอยู่ • กดปิด' : 'ปิดการดูผลไว้ก่อน • กดเปิด'}</span>
            </button>
          )}
          {canEdit && stageView === 'district' && (
            <button
              onClick={handleOpenScoreModal}
              className="px-5 py-2.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm sm:text-base shadow-md flex items-center gap-2 cursor-pointer transition-all"
            >
              <Plus className="w-4 h-4" />
              <span>บันทึกผลการแข่งขัน</span>
            </button>
          )}
          {canEdit && stageView === 'network' && (
            <button
              onClick={() => setCurrentPath('/network')}
              className="px-5 py-2.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm sm:text-base shadow-md flex items-center gap-2 cursor-pointer transition-all"
            >
              <Building2 className="w-4 h-4" />
              <span>จัดการคะแนนระดับเครือข่าย</span>
            </button>
          )}

          <button
            onClick={() => window.print()}
            className="px-4 py-2.5 rounded-full bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-sm sm:text-base font-semibold flex items-center gap-2 shadow-xs transition-all cursor-pointer no-print"
          >
            <Printer className="w-4 h-4 text-slate-500" />
            <span>พิมพ์รายงาน</span>
          </button>
        </div>
      </div>

      {/* Admin Closed-Mode Preview Banner */}
      {!isResultsOpen && isAdminOverride && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 flex items-start gap-3 shadow-xs no-print">
          <Lock className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="text-xs font-sarabun">
            <p className="font-bold font-prompt text-sm text-amber-900">
              ระบบดูผลการแข่งขันกำลังปิดไว้สำหรับผู้ใช้ทั่วไป (สิทธิ์แอดมิน: สามารถเข้าดูและจัดการได้)
            </p>
            <p className="text-amber-700 mt-0.5">
              โรงเรียนและบุคคลทั่วไปจะเห็นการ์ดแจ้งเตือนสถานะปิดชั่วคราว จนกว่าแอดมินศูนย์เครือข่ายขึ้นไปจะกดเปิดให้ดูผล
            </p>
          </div>
        </div>
      )}

      {isResultsLocked ? (
        <div className="rounded-4xl bg-white/95 border border-amber-200 p-8 sm:p-12 text-center shadow-sm space-y-4">
          <div className="w-16 h-16 rounded-3xl bg-amber-100 text-amber-600 flex items-center justify-center mx-auto">
            <Lock className="w-8 h-8" />
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold font-prompt text-slate-900">
            ยังไม่เปิดให้ดูผลการแข่งขันในขณะนี้
          </h2>
          <p className="text-sm text-slate-600 font-sarabun max-w-md mx-auto leading-relaxed">
            {systemLocks?.resultsClosedNote || 'ระบบยังไม่เปิดให้ดูผลการแข่งขัน อยู่ระหว่างดำเนินการแข่งขันและตรวจสอบคะแนน'}
          </p>
          {setCurrentPath && (
            <div className="pt-2">
              <button
                type="button"
                onClick={() => setCurrentPath('/')}
                className="px-6 py-2.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold font-prompt shadow-sm transition-all cursor-pointer"
              >
                กลับหน้าหลัก
              </button>
            </div>
          )}
        </div>
      ) : (
        <>
      {/* Unified Stage Switcher, Search & Award Filter Toolbar */}
      <div className="glass-panel p-4 rounded-2xl border border-slate-200/80 space-y-3 no-print">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="bg-slate-100/90 p-1 rounded-2xl inline-flex items-center gap-1">
            <button
              type="button"
              onClick={() => setStageView('district')}
              className={`px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-bold font-prompt flex items-center gap-1.5 transition-all cursor-pointer ${
                stageView === 'district'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Trophy className="w-3.5 h-3.5" />
              <span>ผลระดับเขต ({results.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setStageView('network')}
              className={`px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-bold font-prompt flex items-center gap-1.5 transition-all cursor-pointer ${
                stageView === 'network'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Building2 className="w-3.5 h-3.5" />
              <span>ผลระดับเครือข่าย ({networkResults.length})</span>
            </button>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {stageView === 'district' && isDistrictScoringClosed && canManageAll && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold">
                <Lock className="w-3.5 h-3.5 text-amber-600" />
                <span>ปิดบันทึกคะแนนตามกรอบเวลา (แอดมินแก้ไขพิเศษได้)</span>
              </span>
            )}
            {(search || awardFilter !== 'ALL') && (
              <button
                type="button"
                onClick={() => { setSearch(''); setAwardFilter('ALL'); }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold font-prompt cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>ล้างตัวกรอง</span>
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-slate-100">
          <div className="relative sm:col-span-2">
            <Search className="w-4.5 h-4.5 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="ค้นหาชื่อผู้แข่งขัน, โรงเรียน, รายการแข่งขัน หรือเลขที่เกียรติบัตร..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2 rounded-xl bg-white border border-slate-200 text-slate-800 text-xs sm:text-sm placeholder-slate-400 focus:outline-none focus:border-blue-500 font-sarabun"
            />
          </div>

          <div className="relative">
            <Filter className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <select
              value={awardFilter}
              onChange={(e) => setAwardFilter(e.target.value)}
              className="w-full pl-10 pr-4 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs sm:text-sm focus:outline-none focus:border-blue-500 appearance-none cursor-pointer font-sarabun"
            >
              <option value="ALL">-- ทุกระดับรางวัล --</option>
              <option value="เหรียญทอง">🥇 เหรียญทอง (80-100)</option>
              <option value="เหรียญเงิน">🥈 เหรียญเงิน (70-79)</option>
              <option value="เหรียญทองแดง">🥉 เหรียญทองแดง (60-69)</option>
              <option value="เข้าร่วม">🏅 เข้าร่วม</option>
            </select>
          </div>
        </div>
      </div>

      {/* Results Table */}
      <div className="glass-panel rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm sm:text-base">
            <thead className="bg-blue-50/80 text-slate-800 uppercase font-bold border-b border-blue-100 text-sm">
              <tr>
                <th className="p-4 w-12 text-center">อันดับ</th>
                <th className="p-4">รายการแข่งขัน</th>
                <th className="p-4">ผู้เข้าแข่งขัน (นักเรียน)</th>
                <th className="p-4">โรงเรียน / เครือข่าย</th>
                <th className="p-4 text-center">คะแนน</th>
                <th className="p-4 text-center">รางวัล</th>
                <th className="p-4 text-center">เลขเกียรติบัตร</th>
                {canEdit && <th className="p-4 text-center w-28 no-print">จัดการ</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-sarabun text-slate-700">
              {filteredResults.length > 0 ? (
                filteredResults.map((r) => (
                  <tr key={r.id} className="hover:bg-blue-50/40 transition-colors">
                    <td className="p-4 text-center">
                      <span className={`inline-flex items-center justify-center w-8 h-8 rounded-full font-bold text-sm ${
                        r.rank === 1 ? 'bg-amber-400 text-amber-950 shadow-xs' :
                        r.rank === 2 ? 'bg-slate-300 text-slate-800' :
                        r.rank === 3 ? 'bg-amber-600 text-white' : 'bg-slate-100 text-slate-600'
                      }`}>
                        {r.rank || '-'}
                      </span>
                    </td>
                    <td className="p-4 font-bold text-slate-800 leading-snug">
                      {r.competitionName}
                      {r.isRepresentative && (
                        <span className="block mt-1 text-[11px] font-bold text-blue-700 bg-blue-50 border border-blue-200 rounded-md px-1.5 py-0.5 w-max">
                          ★ ตัวแทนระดับเขต
                        </span>
                      )}
                    </td>
                    <td className="p-4 font-bold text-blue-700">
                      {r.studentName}
                      <span className="block text-xs text-slate-500 font-normal">ครู: {r.teacherName || '-'}</span>
                    </td>
                    <td className="p-4">
                      <span className="text-slate-900 font-semibold block text-sm sm:text-base">{r.schoolName}</span>
                      <span className="text-xs sm:text-sm text-slate-500 font-medium">{r.network}</span>
                    </td>
                    <td className="p-4 text-center font-mono font-bold text-blue-600 text-base sm:text-lg">
                      {r.attendanceStatus === 'absent' || r.awardLevel === 'ไม่มาแข่ง'
                        ? '-'
                        : r.attendanceStatus === 'disqualified' || r.awardLevel === 'ถูกตัดสิทธิ์'
                        ? '-'
                        : r.score}
                    </td>
                    <td className="p-4 text-center">
                      {r.attendanceStatus === 'absent' || r.awardLevel === 'ไม่มาแข่ง' ? (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs sm:text-sm font-bold bg-slate-100 text-slate-600 border border-slate-300">
                          ไม่มาแข่ง
                        </span>
                      ) : r.attendanceStatus === 'disqualified' || r.awardLevel === 'ถูกตัดสิทธิ์' ? (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs sm:text-sm font-bold bg-rose-100 text-rose-700 border border-rose-300">
                          ถูกตัดสิทธิ์
                        </span>
                      ) : (
                        <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs sm:text-sm font-bold shadow-xs ${
                          r.awardLevel === 'เหรียญทอง'
                            ? 'bg-amber-100 text-amber-900 border border-amber-300'
                            : r.awardLevel === 'เหรียญเงิน'
                            ? 'bg-slate-100 text-slate-800 border border-slate-300'
                            : 'bg-orange-100 text-orange-900 border border-orange-300'
                        }`}>
                          <Award className="w-4 h-4" />
                          <span>{r.awardLevel}</span>
                        </span>
                      )}
                    </td>
                    <td className="p-4 text-center">
                      {r.attendanceStatus === 'absent' || r.attendanceStatus === 'disqualified' || r.awardLevel === 'ไม่มาแข่ง' || r.awardLevel === 'ถูกตัดสิทธิ์' ? (
                        <span className="text-xs text-slate-400 font-sarabun">ไม่มีสิทธิ์รับเกียรติบัตร</span>
                      ) : r.certNumber ? (
                        <button
                          onClick={() => setCurrentPath(`/download?search=${encodeURIComponent(r.certNumber)}`)}
                          className="px-3 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100 text-xs sm:text-sm font-mono font-bold cursor-pointer transition-colors"
                        >
                          {r.certNumber}
                        </button>
                      ) : (
                        <span className="text-xs text-slate-400 font-sarabun">
                          {r.isTransferredToDistrict ? 'โอนเข้าเขตแล้ว' : r.isSelectedForDistrict ? 'ตัวแทนกลุ่ม' : 'ระดับเครือข่าย'}
                        </span>
                      )}
                    </td>
                    {canEdit && (
                      <td className="p-4 text-center no-print">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            onClick={() => handleOpenEditModal(r)}
                            className="p-1.5 rounded-lg bg-blue-50 text-blue-600 hover:bg-blue-100 border border-blue-200 cursor-pointer transition-colors"
                            title="แก้ไขผลคะแนน"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDeleteResult(r.id)}
                            className="p-1.5 rounded-lg bg-red-50 text-red-600 hover:bg-red-100 border border-red-200 cursor-pointer transition-colors"
                            title="ลบ"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={canEdit ? 8 : 7} className="p-10 text-center text-slate-400 text-sm sm:text-base font-sarabun">
                    ยังไม่มีผลการแข่งขันบันทึกในระบบ
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Record Score Modal (Add) */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white p-6 sm:p-7 rounded-3xl border border-slate-100 max-w-lg w-full space-y-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-bold text-slate-800 font-prompt flex items-center gap-2">
                <Trophy className="w-6 h-6 text-blue-600" />
                <span>บันทึกผลการแข่งขัน</span>
              </h3>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-700 text-xl font-bold cursor-pointer">✕</button>
            </div>

            <form onSubmit={handleSaveScore} className="space-y-4 text-sm sm:text-base font-sarabun">
              <div>
                <label className="text-slate-800 block mb-1.5 font-bold">เลือกผู้เข้าแข่งขัน *</label>
                <select
                  value={selectedPartId}
                  onChange={(e) => setSelectedPartId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 text-sm sm:text-base focus:outline-none focus:border-blue-500 font-sarabun"
                  required
                >
                  {participants.map((p) => (
                    <option key={p.id} value={p.id}>
                      [{p.competitionName}] {p.studentName} - {p.schoolName}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3.5">
                <div>
                  <label className="text-slate-800 block mb-1.5 font-bold">คะแนนรวม (0 - 100) *</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    max="100"
                    placeholder="เช่น 85.5"
                    value={scoreInput}
                    onChange={(e) => setScoreInput(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 text-base font-mono focus:outline-none focus:border-blue-500"
                    required
                  />
                </div>

                <div>
                  <label className="text-slate-800 block mb-1.5 font-bold">อันดับที่</label>
                  <input
                    type="number"
                    min="1"
                    placeholder="เช่น 1"
                    value={rankInput}
                    onChange={(e) => setRankInput(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 text-base font-mono focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="isRepInput"
                  checked={isRepInput}
                  onChange={(e) => setIsRepInput(e.target.checked)}
                  className="w-4 h-4 rounded text-blue-600 border-slate-300 focus:ring-blue-500"
                />
                <label htmlFor="isRepInput" className="text-sm font-semibold text-slate-700 cursor-pointer">
                  เป็นตัวแทนไปแข่งขันต่อในระดับเขตพื้นที่
                </label>
              </div>

              <div className="pt-3 flex justify-end gap-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-5 py-2.5 rounded-full bg-slate-100 text-slate-700 hover:bg-slate-200 font-semibold text-sm cursor-pointer transition-colors"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm shadow-md cursor-pointer transition-colors"
                >
                  บันทึกผล
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Score Modal */}
      {isEditModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white p-6 sm:p-7 rounded-3xl border border-slate-100 max-w-lg w-full space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center font-bold">
                  <Edit3 className="w-4.5 h-4.5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold font-prompt text-slate-800">แก้ไขผลคะแนนการแข่งขัน</h3>
                  <p className="text-xs text-slate-500 font-sarabun truncate max-w-xs">{editingTargetName}</p>
                </div>
              </div>
              <button
                onClick={() => setIsEditModalOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEditScore} className="space-y-4 text-sm sm:text-base font-sarabun">
              <div className="grid grid-cols-2 gap-3.5">
                <div>
                  <label className="text-slate-800 block mb-1.5 font-bold text-sm">คะแนนรวม (0 - 100) *</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    max="100"
                    value={editScoreInput}
                    onChange={(e) => setEditScoreInput(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 text-base font-mono focus:outline-none focus:border-blue-500"
                    required
                  />
                </div>

                <div>
                  <label className="text-slate-800 block mb-1.5 font-bold text-sm">อันดับที่</label>
                  <input
                    type="number"
                    min="1"
                    value={editRankInput}
                    onChange={(e) => setEditRankInput(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 text-base font-mono focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div className="p-3 bg-blue-50/70 rounded-xl text-xs text-blue-800 font-sarabun space-y-1">
                <p><strong>ระดับรางวัลจะถูกคำนวณใหม่อัตโนมัติ:</strong></p>
                <p>• 80.00 - 100.00 : เหรียญทอง</p>
                <p>• 70.00 - 79.99 : เหรียญเงิน</p>
                <p>• 60.00 - 69.99 : เหรียญทองแดง</p>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="editIsRepInput"
                  checked={editIsRepInput}
                  onChange={(e) => setEditIsRepInput(e.target.checked)}
                  className="w-4 h-4 rounded text-blue-600 border-slate-300 focus:ring-blue-500"
                />
                <label htmlFor="editIsRepInput" className="text-sm font-semibold text-slate-700 cursor-pointer">
                  เป็นตัวแทนไปแข่งขันต่อในระดับเขตพื้นที่
                </label>
              </div>

              <div className="pt-3 flex justify-end gap-2.5 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
                  className="px-5 py-2.5 rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200 font-semibold text-sm cursor-pointer transition-colors"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm shadow-md flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Save className="w-4 h-4" />
                  <span>บันทึกการแก้ไข</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
        </>
      )}

    </div>
  );
};

export default Results;
