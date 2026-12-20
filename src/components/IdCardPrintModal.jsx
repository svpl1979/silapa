import React, { useState, useMemo, useRef } from 'react';
import {
  X, Printer, Download, CreditCard, Users, User, CheckSquare, Square, Scissors, MapPin, Camera
} from 'lucide-react';
import { normalizeEntryMembers } from '../utils/memberUtils';
import { withInlineDriveImages } from '../firebase/storageService';
import {
  splitEventTitle,
  STUDENT_TOP_WAVE_SVG,
  TEACHER_TOP_WAVE_SVG,
  STUDENT_BOTTOM_WAVE_SVG,
  TEACHER_BOTTOM_WAVE_SVG,
  THAI_TEMPLE_WATERMARK_SVG,
  GREEN_FOLIAGE_BG_SVG,
  GOLD_TROPHY_RIBBON_SVG,
  BOOKS_STACK_SVG,
  MINI_TROPHY_ICON_SVG,
  MINI_TEACHER_ICON_SVG,
  PHOTO_SILHOUETTE_SVG,
} from '../utils/idCardArtwork';

const escapeHtml = (str = '') =>
  String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const SvgLayer = ({ svg, style, className = '' }) => (
  <div
    className={className}
    style={{ pointerEvents: 'none', lineHeight: 0, ...style }}
    dangerouslySetInnerHTML={{ __html: svg }}
  />
);

/**
 * Reusable high-craft ID card design with explicit hex/rgba styles so html2canvas (PDF)
 * and Live Preview render identically to the A4 print layout.
 */
const IdCardDesign = ({
  card,
  eventTitle,
  eventYear,
  stageLabel,
  isCompact,
  showCutLines,
  showVenueDate,
  showSignature,
}) => {
  const isStudent = card.role === 'student';
  const { mainTitle, editionLabel } = splitEventTitle(eventTitle, eventYear);
  const venueText = showVenueDate
    ? [card.venue && `สนาม: ${card.venue}`, card.date && `วันที่: ${card.date}`]
        .filter(Boolean)
        .join(' • ')
    : '';

  const theme = isStudent
    ? {
        outerBorder: '#0284c7',
        cardBg: 'linear-gradient(180deg, #dff0ff 0%, #ffffff 38%, #edf5ff 100%)',
        topWave: STUDENT_TOP_WAVE_SVG,
        bottomWave: STUDENT_BOTTOM_WAVE_SVG,
        bgDecor: THAI_TEMPLE_WATERMARK_SVG,
        miniIcon: MINI_TROPHY_ICON_SVG,
        photoBorder: '#93c5fd',
        ribbonBg: 'linear-gradient(90deg, #0369a1 0%, #2563eb 100%)',
        nameColor: '#0f2c6b',
        subBg: 'linear-gradient(180deg, #ffffff 0%, #dbeafe 100%)',
        subBorder: '#93c5fd',
        subColor: '#1e3a8a',
        pillBorder: '#bfdbfe',
        rolePillColor: '#0c4a6e',
      }
    : {
        outerBorder: '#16a34a',
        cardBg: 'linear-gradient(180deg, #dcfce7 0%, #ffffff 38%, #f0fdf4 100%)',
        topWave: TEACHER_TOP_WAVE_SVG,
        bottomWave: TEACHER_BOTTOM_WAVE_SVG,
        bgDecor: GREEN_FOLIAGE_BG_SVG,
        miniIcon: MINI_TEACHER_ICON_SVG,
        photoBorder: '#86efac',
        ribbonBg: 'linear-gradient(90deg, #047857 0%, #16a34a 100%)',
        nameColor: '#064e3b',
        subBg: 'linear-gradient(180deg, #ffffff 0%, #dcfce7 100%)',
        subBorder: '#86efac',
        subColor: '#166534',
        pillBorder: '#bbf7d0',
        rolePillColor: '#065f46',
      };

  return (
    <div
      style={{
        padding: showCutLines ? '3px' : '0px',
        border: showCutLines ? '1px dashed #94a3b8' : 'none',
        borderRadius: '15px',
        backgroundColor: '#ffffff',
        breakInside: 'avoid',
      }}
    >
      <div
        style={{
          position: 'relative',
          height: isCompact ? '194px' : '242px',
          borderRadius: '13px',
          border: `2px solid ${theme.outerBorder}`,
          background: theme.cardBg,
          boxShadow: '0 4px 14px rgba(15, 23, 42, 0.14)',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          fontFamily: "'Sarabun', sans-serif",
        }}
      >
        {/* Background Atmospheric Layer */}
        {isStudent ? (
          <SvgLayer
            svg={theme.bgDecor}
            style={{
              position: 'absolute',
              left: 0,
              bottom: isCompact ? '18px' : '22px',
              width: '66%',
              height: '66%',
              zIndex: 1,
            }}
          />
        ) : (
          <SvgLayer
            svg={theme.bgDecor}
            style={{
              position: 'absolute',
              inset: 0,
              zIndex: 1,
            }}
          />
        )}

        {/* Top Glossy Curved Wave */}
        <SvgLayer
          svg={theme.topWave}
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: isCompact ? '48px' : '58px',
            zIndex: 2,
          }}
        />

        {/* Bottom Glossy Curved Wave */}
        <SvgLayer
          svg={theme.bottomWave}
          style={{
            position: 'absolute',
            bottom: 0,
            left: 0,
            right: 0,
            height: isCompact ? '32px' : '38px',
            zIndex: 2,
          }}
        />

        {/* 3D Side Prop Artwork */}
        {isStudent ? (
          <SvgLayer
            svg={GOLD_TROPHY_RIBBON_SVG}
            style={{
              position: 'absolute',
              right: isCompact ? '4px' : '6px',
              top: isCompact ? '39px' : '48px',
              width: isCompact ? '54px' : '68px',
              height: isCompact ? '64px' : '82px',
              zIndex: 3,
            }}
          />
        ) : (
          <SvgLayer
            svg={BOOKS_STACK_SVG}
            style={{
              position: 'absolute',
              left: isCompact ? '2px' : '4px',
              bottom: isCompact ? '23px' : '28px',
              width: isCompact ? '64px' : '78px',
              height: isCompact ? '44px' : '54px',
              zIndex: 5,
            }}
          />
        )}

        {/* Header Overlay Content */}
        <div
          style={{
            position: 'relative',
            zIndex: 4,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '6px',
            padding: isCompact ? '5px 8px 3px 10px' : '6px 10px 4px 12px',
          }}
        >
          <div style={{ minWidth: 0, flex: 1 }}>
            <div
              style={{
                fontFamily: "'Prompt', 'Sarabun', sans-serif",
                fontSize: isCompact ? '9.5px' : '11.5px',
                fontWeight: 800,
                lineHeight: 1.2,
                color: '#ffffff',
                textShadow: '0 1px 2px rgba(0, 0, 0, 0.28)',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              <span>{mainTitle}</span>
              {editionLabel ? (
                <span style={{ color: '#fde047', marginLeft: '4px' }}>{editionLabel}</span>
              ) : null}
            </div>
            <div
              style={{
                fontSize: isCompact ? '8px' : '9px',
                fontWeight: 600,
                color: '#f0f9ff',
                lineHeight: 1.25,
                textShadow: '0 1px 1px rgba(0, 0, 0, 0.2)',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              สพป.ยโสธร เขต ๑ • {stageLabel}
            </div>
          </div>

          {/* Glossy White Top-Right Role Capsule */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '5px',
              background: 'linear-gradient(180deg, #ffffff 0%, #f8fafc 100%)',
              borderRadius: '999px',
              padding: isCompact ? '2px 7px 2px 3px' : '3px 9px 3px 4px',
              border: '1.5px solid rgba(255,255,255,0.95)',
              boxShadow: '0 2px 6px rgba(15, 23, 42, 0.24)',
              flexShrink: 0,
            }}
          >
            <SvgLayer
              svg={theme.miniIcon}
              style={{
                width: isCompact ? '18px' : '22px',
                height: isCompact ? '18px' : '22px',
                flexShrink: 0,
              }}
            />
            {isStudent ? (
              <div
                style={{
                  fontFamily: "'Prompt', 'Sarabun', sans-serif",
                  fontSize: isCompact ? '7.5px' : '8.5px',
                  fontWeight: 800,
                  lineHeight: 1.05,
                  color: theme.rolePillColor,
                  textAlign: 'center',
                }}
              >
                <div>นักเรียน</div>
                <div>ผู้เข้าแข่งขัน</div>
              </div>
            ) : (
              <div
                style={{
                  fontFamily: "'Prompt', 'Sarabun', sans-serif",
                  fontSize: isCompact ? '8.5px' : '9.5px',
                  fontWeight: 800,
                  lineHeight: 1.1,
                  color: theme.rolePillColor,
                  whiteSpace: 'nowrap',
                }}
              >
                ครูผู้ฝึกสอน
              </div>
            )}
          </div>
        </div>

        {/* Main Card Body */}
        <div
          style={{
            position: 'relative',
            zIndex: 4,
            display: 'flex',
            alignItems: 'flex-start',
            gap: isCompact ? '7px' : '10px',
            padding: isCompact ? '5px 8px 4px 10px' : '7px 12px 5px 12px',
            flex: 1,
            minHeight: 0,
          }}
        >
          {/* Left Portrait Frame */}
          <div
            style={{
              position: 'relative',
              width: isCompact ? '60px' : '72px',
              height: isCompact ? '76px' : '92px',
              flexShrink: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <div
              style={{
                position: 'relative',
                zIndex: 2,
                width: isCompact ? '58px' : '70px',
                height: isCompact ? '72px' : '88px',
                borderRadius: '8px',
                border: `2px solid ${theme.photoBorder}`,
                backgroundColor: '#eff6ff',
                overflow: 'hidden',
                boxShadow: '0 2px 6px rgba(15, 23, 42, 0.14)',
              }}
            >
              {card.photo ? (
                <img
                  src={card.photo}
                  alt={card.name}
                  crossOrigin="anonymous"
                  referrerPolicy="no-referrer"
                  style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                />
              ) : (
                <SvgLayer
                  svg={PHOTO_SILHOUETTE_SVG}
                  style={{ width: '100%', height: '100%' }}
                />
              )}
            </div>

            {!card.photo && (
              <div
                style={{
                  position: 'absolute',
                  bottom: isCompact ? '4px' : '5px',
                  left: '50%',
                  transform: 'translateX(-50%)',
                  zIndex: 3,
                  background: theme.ribbonBg,
                  color: '#ffffff',
                  fontFamily: "'Prompt', 'Sarabun', sans-serif",
                  fontSize: isCompact ? '7px' : '8px',
                  fontWeight: 700,
                  padding: isCompact ? '1px 7px' : '1.5px 9px',
                  borderRadius: '999px',
                  border: '1px solid rgba(255, 255, 255, 0.9)',
                  boxShadow: '0 2px 4px rgba(15, 23, 42, 0.25)',
                  whiteSpace: 'nowrap',
                }}
              >
                ติดรูป 1 นิ้ว
              </div>
            )}
          </div>

          {/* Right Information Column */}
          <div
            style={{
              flex: 1,
              minWidth: 0,
              display: 'flex',
              flexDirection: 'column',
              gap: isCompact ? '2px' : '3px',
            }}
          >
            <div style={{ paddingRight: isStudent ? (isCompact ? '44px' : '54px') : '0px' }}>
              <div
                style={{
                  fontFamily: "'Prompt', 'Sarabun', sans-serif",
                  fontSize: isCompact ? '12.5px' : '15px',
                  fontWeight: 800,
                  color: theme.nameColor,
                  lineHeight: 1.18,
                  wordBreak: 'break-word',
                }}
              >
                {card.name}
              </div>

              <div style={{ marginTop: isCompact ? '2px' : '3px' }}>
                <span
                  style={{
                    display: 'inline-block',
                    background: theme.subBg,
                    color: theme.subColor,
                    border: `1px solid ${theme.subBorder}`,
                    borderRadius: '999px',
                    padding: isCompact ? '0.5px 8px' : '1.5px 10px',
                    fontSize: isCompact ? '8.5px' : '10px',
                    fontWeight: 700,
                    lineHeight: 1.35,
                    boxShadow: '0 1px 2px rgba(15, 23, 42, 0.08)',
                  }}
                >
                  {card.subInfo}
                </span>
              </div>

              <div
                style={{
                  marginTop: isCompact ? '3px' : '4px',
                  fontSize: isCompact ? '9px' : '10.5px',
                  color: '#0f172a',
                  lineHeight: 1.25,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                <strong style={{ fontWeight: 700 }}>โรงเรียน :</strong> {card.schoolName}
              </div>

              {card.network && (
                <div
                  style={{
                    fontSize: isCompact ? '9px' : '10.5px',
                    color: '#1e293b',
                    lineHeight: 1.25,
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  <strong style={{ fontWeight: 700 }}>เครือข่าย :</strong> {card.network}
                </div>
              )}
            </div>

            <div
              style={{
                paddingRight: isStudent ? (isCompact ? '20px' : '26px') : '0px',
                fontSize: isCompact ? '8.5px' : '10px',
                color: '#0f172a',
                lineHeight: 1.25,
                display: '-webkit-box',
                WebkitLineClamp: 2,
                WebkitBoxOrient: 'vertical',
                overflow: 'hidden',
              }}
            >
              <strong style={{ fontWeight: 700 }}>รายการ :</strong>{' '}
              {card.compCode ? `[${card.compCode}] ` : ''}
              {card.compName}
            </div>

            {venueText && (
              <div
                style={{
                  fontSize: isCompact ? '7.5px' : '8.8px',
                  color: '#334155',
                  fontStyle: 'italic',
                  lineHeight: 1.2,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {venueText}
              </div>
            )}
          </div>
        </div>

        {/* Footer White Floating Pills */}
        <div
          style={{
            position: 'relative',
            zIndex: 6,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '6px',
            padding: isCompact ? '0 8px 5px 8px' : '0 10px 6px 10px',
          }}
        >
          <span
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '999px',
              border: `1px solid ${theme.pillBorder}`,
              padding: isCompact ? '1.5px 8px' : '2.5px 10px',
              fontSize: isCompact ? '8px' : '9px',
              fontWeight: 700,
              color: '#0f172a',
              boxShadow: '0 1px 4px rgba(15, 23, 42, 0.2)',
              whiteSpace: 'nowrap',
            }}
          >
            รหัสบัตร :{' '}
            <span style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' }}>
              {card.cardId}
            </span>
          </span>

          {showSignature && (
            <span
              style={{
                backgroundColor: '#ffffff',
                borderRadius: '999px',
                border: `1px solid ${theme.pillBorder}`,
                padding: isCompact ? '1.5px 8px' : '2.5px 10px',
                fontSize: isCompact ? '7.5px' : '8.5px',
                fontWeight: 600,
                color: '#1e293b',
                boxShadow: '0 1px 4px rgba(15, 23, 42, 0.2)',
                whiteSpace: 'nowrap',
              }}
            >
              ลงชื่อ .......................... คณะกรรมการ
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

const buildRefPrefix = (entry, idx) => {
  const raw = String(entry?.id || idx + 1).replace(/[^a-zA-Z0-9]/g, '');
  return (raw.slice(-5) || String(idx + 1).padStart(4, '0')).toUpperCase();
};

const chunkArray = (arr, size) => {
  const pages = [];
  for (let i = 0; i < arr.length; i += size) {
    pages.push(arr.slice(i, i + size));
  }
  return pages;
};

const IdCardPrintModal = ({
  isOpen,
  onClose,
  entries = [],
  stageLabel = 'ระดับเขตพื้นที่การศึกษา',
  settings = {},
  competitions = [],
}) => {
  const previewRef = useRef(null);

  const [roleFilter, setRoleFilter] = useState('all'); // 'all' | 'student' | 'teacher'
  const [cardsPerPage, setCardsPerPage] = useState(6); // 6 (2x3) | 8 (2x4)
  const [showCutLines, setShowCutLines] = useState(true);
  const [showVenueDate, setShowVenueDate] = useState(true);
  const [showSignature, setShowSignature] = useState(true);
  const [onlyWithPhoto, setOnlyWithPhoto] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [pdfError, setPdfError] = useState('');

  const allCards = useMemo(() => {
    const list = [];
    (entries || []).forEach((entry, entryIdx) => {
      if (!entry) return;
      const comp = competitions.find((c) => c.id === entry.competitionId);
      const { students, teachers } = normalizeEntryMembers(entry, false);
      const refPrefix = buildRefPrefix(entry, entryIdx);
      const compCode = comp?.code || entry.competitionCode || '';
      const compName = entry.competitionName || (comp ? `${comp.name} (${comp.level})` : '');
      const groupName = comp?.group || entry.group || '';
      const venue = comp?.venue || '';
      const date = comp?.date || '';
      const schoolName = entry.schoolName || '-';
      const network = entry.network || '';

      students.forEach((st, i) => {
        if (!st.name) return;
        list.push({
          key: `${entry.id || entryIdx}-st-${i}`,
          role: 'student',
          roleBadge: 'นักเรียนผู้เข้าแข่งขัน',
          roleTitle: 'บัตรประจำตัวนักเรียนผู้เข้าแข่งขัน',
          name: st.name,
          subInfo: st.level ? `ระดับชั้น ${st.level}` : comp?.level ? `ระดับ ${comp.level}` : 'นักเรียนผู้เข้าแข่งขัน',
          photo: st.photo || '',
          schoolName,
          network,
          compCode,
          compName,
          groupName,
          venue,
          date,
          cardId: `ST-${refPrefix}-${i + 1}`,
        });
      });

      teachers.forEach((tc, i) => {
        if (!tc.name) return;
        list.push({
          key: `${entry.id || entryIdx}-tc-${i}`,
          role: 'teacher',
          roleBadge: 'ครูผู้ฝึกสอน',
          roleTitle: 'บัตรประจำตัวครูผู้ฝึกสอน',
          name: tc.name,
          subInfo: tc.phone ? `ครูผู้ฝึกสอน • โทร ${tc.phone}` : 'ครูผู้ฝึกสอน',
          photo: tc.photo || '',
          schoolName,
          network,
          compCode,
          compName,
          groupName,
          venue,
          date,
          cardId: `TC-${refPrefix}-${i + 1}`,
        });
      });
    });
    return list;
  }, [entries, competitions]);

  const filteredCards = useMemo(() => {
    return allCards.filter((card) => {
      if (roleFilter === 'student' && card.role !== 'student') return false;
      if (roleFilter === 'teacher' && card.role !== 'teacher') return false;
      if (onlyWithPhoto && !card.photo) return false;
      return true;
    });
  }, [allCards, roleFilter, onlyWithPhoto]);

  const studentCount = useMemo(
    () => allCards.filter((c) => c.role === 'student').length,
    [allCards]
  );
  const teacherCount = useMemo(
    () => allCards.filter((c) => c.role === 'teacher').length,
    [allCards]
  );

  const pages = useMemo(() => chunkArray(filteredCards, cardsPerPage), [filteredCards, cardsPerPage]);

  if (!isOpen) return null;

  const eventTitle = settings?.title || 'งานศิลปหัตถกรรมนักเรียน ครั้งที่ ๗๔';
  const eventYear = settings?.academicYear || '๒๕๖๙';
  const isCompact = cardsPerPage === 8;

  const renderCardHtml = (card) => {
    const isStudent = card.role === 'student';
    const { mainTitle, editionLabel } = splitEventTitle(eventTitle, eventYear);
    const outerBorder = isStudent ? '#0284c7' : '#16a34a';
    const cardBg = isStudent
      ? 'linear-gradient(180deg, #dff0ff 0%, #ffffff 38%, #edf5ff 100%)'
      : 'linear-gradient(180deg, #dcfce7 0%, #ffffff 38%, #f0fdf4 100%)';
    const topWave = isStudent ? STUDENT_TOP_WAVE_SVG : TEACHER_TOP_WAVE_SVG;
    const bottomWave = isStudent ? STUDENT_BOTTOM_WAVE_SVG : TEACHER_BOTTOM_WAVE_SVG;
    const bgDecor = isStudent ? THAI_TEMPLE_WATERMARK_SVG : GREEN_FOLIAGE_BG_SVG;
    const miniIcon = isStudent ? MINI_TROPHY_ICON_SVG : MINI_TEACHER_ICON_SVG;
    const photoBorder = isStudent ? '#93c5fd' : '#86efac';
    const ribbonBg = isStudent
      ? 'linear-gradient(90deg, #0369a1 0%, #2563eb 100%)'
      : 'linear-gradient(90deg, #047857 0%, #16a34a 100%)';
    const nameColor = isStudent ? '#0f2c6b' : '#064e3b';
    const subBg = isStudent
      ? 'linear-gradient(180deg, #ffffff 0%, #dbeafe 100%)'
      : 'linear-gradient(180deg, #ffffff 0%, #dcfce7 100%)';
    const subBorder = isStudent ? '#93c5fd' : '#86efac';
    const subColor = isStudent ? '#1e3a8a' : '#166534';
    const pillBorder = isStudent ? '#bfdbfe' : '#bbf7d0';
    const rolePillColor = isStudent ? '#0c4a6e' : '#065f46';

    const venueParts = [];
    if (card.venue) venueParts.push(`สนาม: ${card.venue}`);
    if (card.date) venueParts.push(`วันที่: ${card.date}`);
    const venueLine = showVenueDate && venueParts.length > 0 ? venueParts.join(' • ') : '';

    const photoInner = card.photo
      ? `<img src="${card.photo}" alt="" referrerpolicy="no-referrer" crossorigin="anonymous" style="width:100%;height:100%;object-fit:cover;display:block;" />`
      : `<div style="width:100%;height:100%;line-height:0;">${PHOTO_SILHOUETTE_SVG}</div>`;

    const rolePillText = isStudent
      ? `<div class="card-role-stack"><div>นักเรียน</div><div>ผู้เข้าแข่งขัน</div></div>`
      : `<div class="card-role-single">ครูผู้ฝึกสอน</div>`;

    return `
      <div class="card-cut-wrap ${showCutLines ? 'with-cut' : ''}">
        <div class="id-card ${isCompact ? 'compact' : ''}" style="border-color:${outerBorder};background:${cardBg};">
          <div class="${isStudent ? 'bg-temple' : 'bg-foliage'}">${bgDecor}</div>
          <div class="wave-top">${topWave}</div>
          <div class="wave-bottom">${bottomWave}</div>
          ${
            isStudent
              ? `<div class="prop-trophy">${GOLD_TROPHY_RIBBON_SVG}</div>`
              : `<div class="prop-books">${BOOKS_STACK_SVG}</div>`
          }

          <div class="card-header">
            <div class="card-event">
              <div class="card-event-title">${escapeHtml(mainTitle)}${
                editionLabel
                  ? ` <span style="color:#fde047;">${escapeHtml(editionLabel)}</span>`
                  : ''
              }</div>
              <div class="card-event-sub">สพป.ยโสธร เขต ๑ • ${escapeHtml(stageLabel)}</div>
            </div>
            <div class="card-role-pill" style="color:${rolePillColor};">
              <div class="card-role-icon">${miniIcon}</div>
              ${rolePillText}
            </div>
          </div>

          <div class="card-body">
            <div class="card-photo-wrap">
              <div class="card-photo" style="border-color:${photoBorder};">
                ${photoInner}
              </div>
              ${
                card.photo
                  ? ''
                  : `<div class="photo-ribbon" style="background:${ribbonBg};">ติดรูป 1 นิ้ว</div>`
              }
            </div>

            <div class="card-info">
              <div class="card-top-lines ${isStudent ? 'clear-trophy' : ''}">
                <div class="card-name" style="color:${nameColor};">${escapeHtml(card.name)}</div>
                <div class="card-subrole" style="background:${subBg};color:${subColor};border-color:${subBorder};">
                  ${escapeHtml(card.subInfo)}
                </div>
                <div class="card-meta"><strong>โรงเรียน :</strong> ${escapeHtml(card.schoolName)}</div>
                ${
                  card.network
                    ? `<div class="card-meta"><strong>เครือข่าย :</strong> ${escapeHtml(card.network)}</div>`
                    : ''
                }
              </div>
              <div class="card-comp ${isStudent ? 'clear-comp-trophy' : ''}">
                <strong>รายการ :</strong> ${card.compCode ? `[${escapeHtml(card.compCode)}] ` : ''}${escapeHtml(card.compName)}
              </div>
              ${venueLine ? `<div class="card-venue">${escapeHtml(venueLine)}</div>` : ''}
            </div>
          </div>

          <div class="card-footer">
            <span class="footer-pill" style="border-color:${pillBorder};">
              รหัสบัตร : <span class="card-id">${escapeHtml(card.cardId)}</span>
            </span>
            ${
              showSignature
                ? `<span class="footer-pill footer-sign" style="border-color:${pillBorder};">ลงชื่อ .......................... คณะกรรมการ</span>`
                : ''
            }
          </div>
        </div>
      </div>
    `;
  };

  const handlePrint = () => {
    if (filteredCards.length === 0) return;

    const pagesHtml = pages
      .map(
        (pageCards, pIdx) => `
      <div class="print-page ${pIdx === pages.length - 1 ? 'last-page' : ''}">
        ${pageCards.map(renderCardHtml).join('')}
      </div>
    `
      )
      .join('');

    const htmlDoc = `<!DOCTYPE html>
<html lang="th">
<head>
  <meta charset="UTF-8" />
  <title>พิมพ์บัตรประจำตัวนักเรียนและครู — ${escapeHtml(stageLabel)}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Prompt:wght@500;600;700;800&family=Sarabun:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <style>
    @page {
      size: A4 portrait;
      margin: 8mm;
    }
    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    html, body {
      margin: 0;
      padding: 0;
      font-family: 'Sarabun', sans-serif;
      color: #0f172a;
      background: #ffffff;
    }
    .print-page {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: ${isCompact ? '3.5mm' : '4.5mm'};
      align-content: start;
      page-break-after: always;
      break-after: page;
    }
    .print-page.last-page {
      page-break-after: auto;
      break-after: auto;
    }
    .card-cut-wrap {
      border-radius: 14px;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .card-cut-wrap.with-cut {
      padding: 1mm;
      border: 1px dashed #94a3b8;
    }
    .id-card {
      position: relative;
      border: 2px solid #0284c7;
      border-radius: 12px;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      height: ${isCompact ? '63mm' : '84mm'};
      box-shadow: 0 2px 6px rgba(15, 23, 42, 0.1);
    }
    .bg-temple {
      position: absolute;
      left: 0;
      bottom: ${isCompact ? '5mm' : '6.5mm'};
      width: 66%;
      height: 66%;
      z-index: 1;
      line-height: 0;
      pointer-events: none;
    }
    .bg-foliage {
      position: absolute;
      inset: 0;
      z-index: 1;
      line-height: 0;
      pointer-events: none;
    }
    .wave-top {
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      height: ${isCompact ? '13mm' : '16.5mm'};
      z-index: 2;
      line-height: 0;
      pointer-events: none;
    }
    .wave-bottom {
      position: absolute;
      bottom: 0;
      left: 0;
      right: 0;
      height: ${isCompact ? '8.5mm' : '10.5mm'};
      z-index: 2;
      line-height: 0;
      pointer-events: none;
    }
    .prop-trophy {
      position: absolute;
      right: 1.5mm;
      top: ${isCompact ? '11.5mm' : '14.5mm'};
      width: ${isCompact ? '15mm' : '20mm'};
      height: ${isCompact ? '18mm' : '24mm'};
      z-index: 3;
      line-height: 0;
      pointer-events: none;
    }
    .prop-books {
      position: absolute;
      left: 1mm;
      bottom: ${isCompact ? '6mm' : '7.8mm'};
      width: ${isCompact ? '17mm' : '22mm'};
      height: ${isCompact ? '12mm' : '15.5mm'};
      z-index: 5;
      line-height: 0;
      pointer-events: none;
    }
    .card-header {
      position: relative;
      z-index: 4;
      padding: ${isCompact ? '3.5px 7px 2px 8px' : '5px 9px 3px 10px'};
      color: #ffffff;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
    }
    .card-event {
      min-width: 0;
      flex: 1;
    }
    .card-event-title {
      font-family: 'Prompt', 'Sarabun', sans-serif;
      font-size: ${isCompact ? '9.5px' : '11.5px'};
      font-weight: 800;
      line-height: 1.2;
      text-shadow: 0 1px 2px rgba(0, 0, 0, 0.28);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .card-event-sub {
      font-size: ${isCompact ? '7.5px' : '8.8px'};
      font-weight: 600;
      color: #f0f9ff;
      line-height: 1.22;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .card-role-pill {
      display: flex;
      align-items: center;
      gap: 4px;
      background: linear-gradient(180deg, #ffffff 0%, #f8fafc 100%);
      border-radius: 999px;
      padding: ${isCompact ? '1.5px 6px 1.5px 2.5px' : '2.5px 8px 2.5px 3.5px'};
      border: 1.5px solid rgba(255, 255, 255, 0.95);
      box-shadow: 0 1.5px 5px rgba(15, 23, 42, 0.22);
      font-family: 'Prompt', 'Sarabun', sans-serif;
      flex-shrink: 0;
    }
    .card-role-icon {
      width: ${isCompact ? '16px' : '20px'};
      height: ${isCompact ? '16px' : '20px'};
      line-height: 0;
      flex-shrink: 0;
    }
    .card-role-stack {
      font-size: ${isCompact ? '7px' : '8px'};
      font-weight: 800;
      line-height: 1.05;
      text-align: center;
    }
    .card-role-single {
      font-size: ${isCompact ? '8px' : '9px'};
      font-weight: 800;
      line-height: 1.1;
      white-space: nowrap;
    }
    .card-body {
      position: relative;
      z-index: 4;
      padding: ${isCompact ? '4px 7px 3px 8px' : '6px 10px 4px 10px'};
      display: flex;
      align-items: flex-start;
      gap: ${isCompact ? '6px' : '9px'};
      flex: 1;
      min-height: 0;
    }
    .card-photo-wrap {
      position: relative;
      width: ${isCompact ? '16mm' : '20mm'};
      height: ${isCompact ? '20.5mm' : '25.5mm'};
      flex-shrink: 0;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .card-photo {
      position: relative;
      z-index: 2;
      width: ${isCompact ? '15.5mm' : '19.5mm'};
      height: ${isCompact ? '19.5mm' : '24.5mm'};
      border-radius: 7px;
      border: 2px solid #93c5fd;
      overflow: hidden;
      background: #eff6ff;
      box-shadow: 0 2px 5px rgba(15, 23, 42, 0.14);
    }
    .photo-ribbon {
      position: absolute;
      bottom: ${isCompact ? '2px' : '3px'};
      left: 50%;
      transform: translateX(-50%);
      z-index: 3;
      color: #ffffff;
      font-family: 'Prompt', 'Sarabun', sans-serif;
      font-size: ${isCompact ? '6.5px' : '7.5px'};
      font-weight: 700;
      padding: ${isCompact ? '1px 5px' : '1.5px 7px'};
      border-radius: 999px;
      border: 1px solid rgba(255, 255, 255, 0.9);
      white-space: nowrap;
    }
    .card-info {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: ${isCompact ? '1.5px' : '2.5px'};
    }
    .card-top-lines.clear-trophy {
      padding-right: ${isCompact ? '13mm' : '16mm'};
    }
    .card-name {
      font-family: 'Prompt', 'Sarabun', sans-serif;
      font-size: ${isCompact ? '11.5px' : '14px'};
      font-weight: 800;
      line-height: 1.18;
      word-break: break-word;
    }
    .card-subrole {
      display: inline-block;
      margin-top: ${isCompact ? '1.5px' : '2.5px'};
      font-size: ${isCompact ? '8px' : '9.5px'};
      font-weight: 700;
      padding: ${isCompact ? '0.5px 6px' : '1px 8px'};
      border-radius: 999px;
      border: 1px solid;
      line-height: 1.3;
    }
    .card-meta {
      margin-top: ${isCompact ? '1.5px' : '2.5px'};
      font-size: ${isCompact ? '8.5px' : '10px'};
      color: #0f172a;
      line-height: 1.24;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .card-comp {
      font-size: ${isCompact ? '8px' : '9.5px'};
      color: #0f172a;
      line-height: 1.24;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }
    .card-comp.clear-comp-trophy {
      padding-right: ${isCompact ? '5mm' : '7mm'};
    }
    .card-venue {
      font-size: ${isCompact ? '7.2px' : '8.5px'};
      color: #334155;
      font-style: italic;
      line-height: 1.2;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .card-footer {
      position: relative;
      z-index: 6;
      padding: ${isCompact ? '0 7px 4px 7px' : '0 9px 5px 9px'};
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
    }
    .footer-pill {
      background: #ffffff;
      border-radius: 999px;
      border: 1px solid #bfdbfe;
      padding: ${isCompact ? '1.5px 7px' : '2px 9px'};
      font-size: ${isCompact ? '7.5px' : '8.5px'};
      font-weight: 700;
      color: #0f172a;
      box-shadow: 0 1px 3px rgba(15, 23, 42, 0.18);
      white-space: nowrap;
    }
    .footer-sign {
      font-weight: 600;
      color: #1e293b;
    }
    .card-id {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-weight: 700;
    }
  </style>
</head>
<body>
  ${pagesHtml}
</body>
</html>`;

    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);

    const iframeDoc = iframe.contentWindow?.document || iframe.contentDocument;
    iframeDoc.open();
    iframeDoc.write(htmlDoc);
    iframeDoc.close();

    iframe.onload = () => {
      setTimeout(() => {
        try {
          iframe.contentWindow?.focus();
          iframe.contentWindow?.print();
        } finally {
          setTimeout(() => {
            if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
          }, 1500);
        }
      }, 350);
    };
  };

  const handleDownloadPdf = async () => {
    if (!previewRef.current || filteredCards.length === 0) return;
    setIsExportingPdf(true);
    setPdfError('');
    try {
      const opt = {
        margin: [6, 6, 6, 6],
        filename: `บัตรประจำตัว-${stageLabel}-${new Date().toISOString().slice(0, 10)}.pdf`,
        image: { type: 'jpeg', quality: 0.96 },
        html2canvas: { scale: 2, useCORS: true, backgroundColor: '#ffffff' },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
        pagebreak: { mode: ['css', 'legacy'] },
      };
      const { default: html2pdf } = await import('html2pdf.js');
      await withInlineDriveImages(previewRef.current, () =>
        html2pdf().set(opt).from(previewRef.current).save()
      );
    } catch (err) {
      console.error('PDF export error:', err);
      setPdfError('ไม่สามารถสร้างไฟล์ PDF ได้ กรุณาลองใช้ปุ่ม "สั่งพิมพ์บัตรประจำตัว (A4)" แทน');
    } finally {
      setIsExportingPdf(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[120] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 overflow-hidden">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-6xl h-[92dvh] flex flex-col overflow-hidden">
        {/* Top Modal Header */}
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-gradient-to-r from-blue-50 via-white to-emerald-50 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white flex items-center justify-center shadow-sm">
              <CreditCard className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-slate-800 font-prompt">
                พิมพ์บัตรประจำตัวนักเรียนและครูผู้ฝึกสอน
              </h2>
              <p className="text-xs text-slate-500 font-sarabun">
                {stageLabel} • รวมทั้งหมด {allCards.length} บัตร (นักเรียน {studentCount} ใบ • ครู {teacherCount} ใบ)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Main Split Body */}
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
          {/* Left Controls */}
          <div className="w-full lg:w-72 border-b lg:border-b-0 lg:border-r border-slate-200 bg-slate-50/70 p-4 space-y-4 overflow-y-auto shrink-0 font-sarabun">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 font-prompt block">
                ประเภทบัตรที่ต้องการพิมพ์
              </label>
              <div className="grid grid-cols-3 lg:grid-cols-1 gap-1.5">
                <button
                  type="button"
                  onClick={() => setRoleFilter('all')}
                  className={`px-3 py-2 rounded-xl text-xs font-bold text-left flex items-center justify-between border cursor-pointer transition-all ${
                    roleFilter === 'all'
                      ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <span>ทั้งหมด</span>
                  <span className="text-[11px] opacity-90">{allCards.length}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setRoleFilter('student')}
                  className={`px-3 py-2 rounded-xl text-xs font-bold text-left flex items-center justify-between border cursor-pointer transition-all ${
                    roleFilter === 'student'
                      ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <span className="flex items-center gap-1.5"><Users className="w-3.5 h-3.5" /> เฉพาะนักเรียน</span>
                  <span className="text-[11px] opacity-90">{studentCount}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setRoleFilter('teacher')}
                  className={`px-3 py-2 rounded-xl text-xs font-bold text-left flex items-center justify-between border cursor-pointer transition-all ${
                    roleFilter === 'teacher'
                      ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <span className="flex items-center gap-1.5"><User className="w-3.5 h-3.5" /> เฉพาะครู</span>
                  <span className="text-[11px] opacity-90">{teacherCount}</span>
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 font-prompt block">
                จำนวนบัตรต่อหน้า A4 (แนวตั้ง)
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setCardsPerPage(6)}
                  className={`py-2 px-3 rounded-xl text-xs font-bold border cursor-pointer ${
                    cardsPerPage === 6
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  6 ใบ / หน้า (ใหญ่)
                </button>
                <button
                  type="button"
                  onClick={() => setCardsPerPage(8)}
                  className={`py-2 px-3 rounded-xl text-xs font-bold border cursor-pointer ${
                    cardsPerPage === 8
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  8 ใบ / หน้า (ประหยัด)
                </button>
              </div>
            </div>

            <div className="space-y-2 pt-1 border-t border-slate-200">
              <label className="text-xs font-bold text-slate-700 font-prompt block">
                ตัวเลือกการแสดงผลบนบัตร
              </label>

              <button
                type="button"
                onClick={() => setShowCutLines((v) => !v)}
                className="w-full flex items-center gap-2 text-xs text-slate-700 py-1 cursor-pointer"
              >
                {showCutLines ? <CheckSquare className="w-4 h-4 text-blue-600" /> : <Square className="w-4 h-4 text-slate-400" />}
                <Scissors className="w-3.5 h-3.5 text-slate-500" />
                <span>แสดงเส้นประสำหรับตัดบัตร</span>
              </button>

              <button
                type="button"
                onClick={() => setShowVenueDate((v) => !v)}
                className="w-full flex items-center gap-2 text-xs text-slate-700 py-1 cursor-pointer"
              >
                {showVenueDate ? <CheckSquare className="w-4 h-4 text-blue-600" /> : <Square className="w-4 h-4 text-slate-400" />}
                <MapPin className="w-3.5 h-3.5 text-slate-500" />
                <span>แสดงสนามแข่งและวันที่</span>
              </button>

              <button
                type="button"
                onClick={() => setShowSignature((v) => !v)}
                className="w-full flex items-center gap-2 text-xs text-slate-700 py-1 cursor-pointer"
              >
                {showSignature ? <CheckSquare className="w-4 h-4 text-blue-600" /> : <Square className="w-4 h-4 text-slate-400" />}
                <span>แสดงช่องลงชื่อคณะกรรมการ</span>
              </button>

              <button
                type="button"
                onClick={() => setOnlyWithPhoto((v) => !v)}
                className="w-full flex items-center gap-2 text-xs text-slate-700 py-1 cursor-pointer"
              >
                {onlyWithPhoto ? <CheckSquare className="w-4 h-4 text-blue-600" /> : <Square className="w-4 h-4 text-slate-400" />}
                <Camera className="w-3.5 h-3.5 text-slate-500" />
                <span>เฉพาะผู้ที่มีรูปถ่ายแล้ว</span>
              </button>
            </div>

            <div className="p-3 rounded-2xl bg-white border border-slate-200 text-xs space-y-1">
              <div className="flex justify-between">
                <span className="text-slate-500">บัตรที่เลือก:</span>
                <strong className="text-slate-800">{filteredCards.length} ใบ</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">จำนวนหน้า A4:</span>
                <strong className="text-blue-700">{pages.length} หน้า</strong>
              </div>
            </div>

            <div className="space-y-2 pt-1">
              <button
                type="button"
                disabled={filteredCards.length === 0}
                onClick={handlePrint}
                className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white font-bold text-xs sm:text-sm font-prompt flex items-center justify-center gap-2 shadow-sm cursor-pointer disabled:cursor-not-allowed"
              >
                <Printer className="w-4 h-4" />
                <span>สั่งพิมพ์บัตรประจำตัว (A4)</span>
              </button>

              <button
                type="button"
                disabled={filteredCards.length === 0 || isExportingPdf}
                onClick={handleDownloadPdf}
                className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white font-bold text-xs sm:text-sm font-prompt flex items-center justify-center gap-2 shadow-sm cursor-pointer disabled:cursor-not-allowed"
              >
                <Download className="w-4 h-4" />
                <span>{isExportingPdf ? 'กำลังสร้างไฟล์ PDF...' : 'ดาวน์โหลดเป็น PDF'}</span>
              </button>
              {pdfError && (
                <p className="text-[11px] text-rose-600 font-bold leading-snug pt-0.5">{pdfError}</p>
              )}
            </div>
          </div>

          {/* Right Live Preview */}
          <div className="flex-1 bg-slate-200/70 p-4 sm:p-6 overflow-y-auto">
            {filteredCards.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center text-slate-500 space-y-2 py-12">
                <CreditCard className="w-12 h-12 text-slate-300" />
                <p className="font-bold font-prompt text-slate-600">ไม่พบบัตรประจำตัวตามตัวกรองที่เลือก</p>
                <p className="text-xs font-sarabun">ลองเปลี่ยนตัวกรองประเภทบัตร หรือปิดตัวเลือก "เฉพาะผู้ที่มีรูปถ่ายแล้ว"</p>
              </div>
            ) : (
              <div ref={previewRef} className="space-y-6 max-w-[820px] mx-auto">
                {pages.map((pageCards, pageIdx) => (
                  <div
                    key={`page-${pageIdx}`}
                    className={`bg-white p-4 sm:p-5 rounded-xl shadow-md border border-slate-300/80 ${
                      pageIdx < pages.length - 1 ? 'mb-6' : ''
                    }`}
                    style={{ pageBreakAfter: pageIdx < pages.length - 1 ? 'always' : 'auto' }}
                  >
                    <div className="flex items-center justify-between text-[11px] text-slate-400 font-sarabun mb-2 pb-1 border-b border-slate-100">
                      <span>ตัวอย่างหน้า {pageIdx + 1} / {pages.length} (A4 แนวตั้ง)</span>
                      <span>{pageCards.length} บัตร</span>
                    </div>

                    <div className={`grid grid-cols-1 sm:grid-cols-2 ${isCompact ? 'gap-2.5' : 'gap-3.5'}`}>
                      {pageCards.map((card) => (
                        <IdCardDesign
                          key={card.key}
                          card={card}
                          eventTitle={eventTitle}
                          eventYear={eventYear}
                          stageLabel={stageLabel}
                          isCompact={isCompact}
                          showCutLines={showCutLines}
                          showVenueDate={showVenueDate}
                          showSignature={showSignature}
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default IdCardPrintModal;
