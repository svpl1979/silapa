import React, { useState, useMemo, useEffect } from 'react';
import {
  BookOpen, FileText, ExternalLink, Search, X, ChevronRight, Layers, Users
} from 'lucide-react';
import { useCompetition } from '../context/CompetitionContext';
import { getCategoryMeta, getCategoryCardStyle } from '../utils/topicIcons';
import {
  SILLAPA_RULES_HOME,
  SILLAPA_ANNOUNCEMENT_PDF,
  getRuleDocForGroup,
  getRuleUrlForCompetition,
} from '../data/competitionRules';

const CompetitionRulesSection = () => {
  const { enabledCompetitions } = useCompetition();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGroup, setSelectedGroup] = useState(null);
  const [modalSearch, setModalSearch] = useState('');

  useEffect(() => {
    if (!selectedGroup) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setSelectedGroup(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedGroup]);

  // Group all enabled competitions by category
  const groupedCategories = useMemo(() => {
    const map = new Map();
    (enabledCompetitions || []).forEach((comp) => {
      const grp = comp.group || 'ไม่ระบุหมวดหมู่';
      if (!map.has(grp)) {
        map.set(grp, {
          group: grp,
          ruleDoc: getRuleDocForGroup(grp),
          competitions: [],
        });
      }
      map.get(grp).competitions.push(comp);
    });
    return Array.from(map.values());
  }, [enabledCompetitions]);

  const filteredCategories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return groupedCategories;
    return groupedCategories.filter(
      (cat) =>
        cat.group.toLowerCase().includes(q) ||
        cat.competitions.some(
          (c) =>
            (c.name || '').toLowerCase().includes(q) ||
            (c.level || '').toLowerCase().includes(q)
        )
    );
  }, [groupedCategories, searchQuery]);

  const activeCategory = useMemo(
    () => groupedCategories.find((c) => c.group === selectedGroup) || null,
    [groupedCategories, selectedGroup]
  );

  const modalCompetitions = useMemo(() => {
    if (!activeCategory) return [];
    const q = modalSearch.trim().toLowerCase();
    if (!q) return activeCategory.competitions;
    return activeCategory.competitions.filter(
      (c) =>
        (c.name || '').toLowerCase().includes(q) ||
        (c.level || '').toLowerCase().includes(q) ||
        (c.code || '').toLowerCase().includes(q)
    );
  }, [activeCategory, modalSearch]);

  return (
    <>
      <section className="rounded-[2rem] bg-white/95 backdrop-blur-xl border-2 border-white shadow-[0_20px_50px_-20px_rgba(37,99,235,0.2)] p-5 sm:p-6 space-y-4">
        {/* Section Header */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-gradient-to-br from-blue-600 via-indigo-500 to-sky-500 text-white shadow-md shadow-blue-500/25 flex items-center justify-center shrink-0">
              <BookOpen className="w-5 h-5 sm:w-6 sm:h-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg sm:text-xl font-extrabold font-prompt text-slate-900">
                  เกณฑ์การแข่งขันแยกตามหมวดหมู่
                </h2>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-[11px] font-bold font-prompt">
                  <FileText className="w-3 h-3" />
                  <span>{groupedCategories.length} หมวด · {(enabledCompetitions || []).length} รายการ</span>
                </span>
              </div>
              <p className="text-xs text-slate-500 font-sarabun mt-0.5">
                คลิกการ์ดหมวดหมู่เพื่อดูรายการแข่งขันทั้งหมดและเปิดอ่าน/ดาวน์โหลดเกณฑ์การแข่งขัน (PDF) อ้างอิง สพฐ.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:flex-initial min-w-[200px]">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ค้นหาหมวด หรือชื่อกิจกรรม..."
                className="w-full pl-8 pr-3 py-1.5 rounded-full bg-slate-50 border border-slate-200 text-xs font-sarabun focus:outline-none focus:bg-white focus:border-blue-500"
              />
            </div>

            <a
              href={SILLAPA_ANNOUNCEMENT_PDF}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 text-[11px] font-bold font-prompt transition-colors shrink-0"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>ประกาศจัดงาน (PDF)</span>
              <ExternalLink className="w-3 h-3 opacity-70" />
            </a>

            <a
              href={SILLAPA_RULES_HOME}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-700 text-[11px] font-bold font-prompt transition-colors shrink-0"
            >
              <span>รวมเกณฑ์ sillapa.net</span>
              <ExternalLink className="w-3 h-3 opacity-70" />
            </a>
          </div>
        </div>

        {/* Compact Premium Category Cards Grid */}
        {filteredCategories.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center text-xs text-slate-500 font-sarabun">
            ไม่พบหมวดหมู่หรือรายการแข่งขันที่ตรงกับคำค้นหา
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-3">
            {filteredCategories.map((cat) => {
              const meta = getCategoryMeta(cat.group);
              const style = getCategoryCardStyle(cat.group);
              const Icon = meta.icon || Layers;

              return (
                <button
                  key={cat.group}
                  type="button"
                  onClick={() => {
                    setModalSearch('');
                    setSelectedGroup(cat.group);
                  }}
                  className={`group relative overflow-hidden rounded-2xl bg-white border p-3.5 text-left transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md cursor-pointer flex flex-col justify-between gap-2.5 ${style.border}`}
                >
                  {/* Subtle top accent gradient line */}
                  <div className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${style.circleGrad} opacity-85`} />

                  <div className="flex items-start gap-2.5 pt-0.5 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl bg-gradient-to-br ${style.circleGrad} text-white flex items-center justify-center shrink-0 shadow-xs group-hover:scale-105 transition-transform`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3 className={`text-xs sm:text-[13px] font-extrabold font-prompt text-slate-800 leading-snug line-clamp-2 ${style.titleHover}`}>
                        {cat.group}
                      </h3>
                      <p className="text-[11px] font-sarabun text-slate-500 mt-0.5">
                        {cat.competitions.length} รายการแข่งขัน
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-[11px] font-prompt">
                    <span className="inline-flex items-center gap-1 text-slate-500 font-semibold">
                      <FileText className="w-3 h-3 text-blue-500" />
                      <span>เกณฑ์ PDF</span>
                    </span>
                    <span className="inline-flex items-center gap-0.5 font-bold text-blue-600 group-hover:translate-x-0.5 transition-transform">
                      <span>ดูรายการ</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* ========================================================= */}
      {/* MODAL: รายการแข่งขันและเอกสารเกณฑ์ของหมวดหมู่ที่เลือก       */}
      {/* ========================================================= */}
      {activeCategory && (
        <div
          className="fixed inset-0 z-[125] flex items-center justify-center p-3 sm:p-4 bg-slate-900/50 backdrop-blur-xs overflow-y-auto"
          onClick={() => setSelectedGroup(null)}
        >
          <div
            className="bg-white rounded-3xl max-w-3xl w-full my-auto max-h-[88dvh] flex flex-col overflow-hidden shadow-2xl border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="px-5 sm:px-6 py-4 bg-gradient-to-r from-blue-600 via-indigo-600 to-sky-500 text-white flex items-start justify-between gap-3">
              <div className="min-w-0">
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/20 text-[10.5px] font-bold font-prompt">
                  <BookOpen className="w-3 h-3" />
                  <span>เกณฑ์การแข่งขัน สพฐ.</span>
                </span>
                <h3 className="text-base sm:text-lg font-extrabold font-prompt mt-1 leading-snug">
                  {activeCategory.group}
                </h3>
                <p className="text-xs text-sky-100 font-sarabun">
                  ทั้งหมด {activeCategory.competitions.length} รายการแข่งขันที่เปิดรับสมัคร
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedGroup(null)}
                className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                aria-label="ปิดหน้าต่าง"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Category Rulebook Primary Action Bar */}
            <div className="px-5 sm:px-6 py-3 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={activeCategory.ruleDoc.pdfUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold font-prompt shadow-xs transition-colors"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>เปิดอ่านเล่มเกณฑ์หมวดนี้ (PDF)</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
                {(activeCategory.ruleDoc.extraDocs || []).map((doc) => (
                  <a
                    key={doc.url}
                    href={doc.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-white hover:bg-blue-50 border border-slate-200 text-slate-700 hover:text-blue-700 text-xs font-bold font-prompt transition-colors"
                  >
                    <FileText className="w-3.5 h-3.5 text-blue-500" />
                    <span>{doc.label}</span>
                    <ExternalLink className="w-3 h-3 opacity-60" />
                  </a>
                ))}
              </div>

              <div className="relative sm:w-56">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={modalSearch}
                  onChange={(e) => setModalSearch(e.target.value)}
                  placeholder="กรองชื่อรายการ..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-sarabun focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>

            {/* Competitions List */}
            <div className="flex-1 overflow-y-auto divide-y divide-slate-100 px-5 sm:px-6 py-2">
              {modalCompetitions.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-400 font-sarabun">
                  ไม่พบรายการแข่งขันที่ตรงกับคำค้นหา
                </div>
              ) : (
                modalCompetitions.map((comp, idx) => {
                  const ruleUrl = getRuleUrlForCompetition(comp);
                  return (
                    <div
                      key={comp.id}
                      className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-slate-50/70 -mx-2 px-2 rounded-xl transition-colors"
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <span className="w-6 h-6 rounded-lg bg-slate-100 text-slate-500 font-mono text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                          {idx + 1}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-xs sm:text-sm font-bold font-prompt text-slate-800">
                              {comp.name}
                            </span>
                            {comp.level && (
                              <span className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-100 text-[10.5px] font-bold font-sarabun">
                                {comp.level}
                              </span>
                            )}
                          </div>
                          {(comp.maxStudents || comp.maxTeachers) && (
                            <p className="text-[11px] text-slate-500 font-sarabun mt-0.5 flex items-center gap-1">
                              <Users className="w-3 h-3 text-slate-400" />
                              <span>
                                นักเรียนสูงสุด {comp.maxStudents || 1} คน · ครูผู้ฝึกสอนสูงสุด {comp.maxTeachers || 1} คน
                              </span>
                            </p>
                          )}
                        </div>
                      </div>

                      <a
                        href={ruleUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 text-[11px] font-extrabold font-prompt transition-colors shrink-0 self-end sm:self-center"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        <span>เกณฑ์การแข่งขัน</span>
                        <ExternalLink className="w-3 h-3 opacity-75" />
                      </a>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default CompetitionRulesSection;
