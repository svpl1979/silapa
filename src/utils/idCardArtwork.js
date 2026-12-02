/**
 * Shared explicit-hex SVG artwork and header text helpers for Student & Teacher ID cards.
 * Uses explicit hex/rgba values everywhere so html2canvas (html2pdf.js) and A4 iframe print
 * render identically without Tailwind v4 oklch() color issues.
 */

/**
 * Split eventTitle & eventYear into main title and highlighted edition/year string.
 * Examples:
 * - ("งานศิลปหัตถกรรมนักเรียน ครั้งที่ 74", "2569") -> { mainTitle: "งานศิลปหัตถกรรมนักเรียน", editionLabel: "ครั้งที่ 74 (2569)" }
 * - ("งานศิลปหัตถกรรมนักเรียน ครั้งที่ ๗๔", "๒๕๖๙") -> { mainTitle: "งานศิลปหัตถกรรมนักเรียน", editionLabel: "ครั้งที่ ๗๔ (๒๕๖๙)" }
 * - ("งานศิลปหัตถกรรมนักเรียน", "") -> { mainTitle: "งานศิลปหัตถกรรมนักเรียน", editionLabel: "" }
 */
export const splitEventTitle = (eventTitle = '', eventYear = '') => {
  const rawTitle = String(eventTitle || '').trim() || 'งานศิลปหัตถกรรมนักเรียน';
  const rawYear = String(eventYear || '').trim();

  const match = rawTitle.match(/^(.*?)\s*(ครั้งที่\s*[^\s()]+(?:\s*\([^)]+\))?)\s*$/);
  if (match) {
    const mainTitle = (match[1] || '').trim() || rawTitle;
    let editionPart = (match[2] || '').trim();
    if (rawYear && !editionPart.includes(rawYear) && !/\([^)]+\)/.test(editionPart)) {
      editionPart = `${editionPart} (${rawYear})`;
    }
    return { mainTitle, editionLabel: editionPart };
  }

  if (rawYear) {
    return { mainTitle: rawTitle, editionLabel: `(${rawYear})` };
  }
  return { mainTitle: rawTitle, editionLabel: '' };
};

export const STUDENT_TOP_WAVE_SVG = `<svg viewBox="0 0 400 76" width="100%" height="100%" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="idStuTopGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0044b3"/>
      <stop offset="48%" stop-color="#0a75ec"/>
      <stop offset="100%" stop-color="#22b2ff"/>
    </linearGradient>
    <linearGradient id="idStuTopSwoosh" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.72"/>
      <stop offset="55%" stop-color="#e0f2fe" stop-opacity="0.88"/>
      <stop offset="100%" stop-color="#7dd3fc" stop-opacity="0.55"/>
    </linearGradient>
  </defs>
  <path d="M0,0 L400,0 L400,58 Q305,74 205,54 Q100,34 0,56 Z" fill="url(#idStuTopSwoosh)"/>
  <path d="M0,0 L400,0 L400,52 Q305,68 205,49 Q100,30 0,51 Z" fill="url(#idStuTopGrad)"/>
  <path d="M0,6 Q110,18 220,7 Q320,-2 400,10 L400,0 L0,0 Z" fill="#ffffff" fill-opacity="0.14"/>
  <path d="M0,48 Q105,29 208,47 Q308,64 400,48 L400,52 Q305,68 205,49 Q100,30 0,51 Z" fill="#ffffff" fill-opacity="0.5"/>
</svg>`;

export const TEACHER_TOP_WAVE_SVG = `<svg viewBox="0 0 400 76" width="100%" height="100%" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="idTchTopGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#045d2c"/>
      <stop offset="48%" stop-color="#0d9b44"/>
      <stop offset="100%" stop-color="#34cf62"/>
    </linearGradient>
    <linearGradient id="idTchTopSwoosh" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#4ade80" stop-opacity="0.65"/>
      <stop offset="55%" stop-color="#dcfce7" stop-opacity="0.9"/>
      <stop offset="100%" stop-color="#86efac" stop-opacity="0.55"/>
    </linearGradient>
  </defs>
  <path d="M0,0 L400,0 L400,58 Q305,74 205,54 Q100,34 0,56 Z" fill="url(#idTchTopSwoosh)"/>
  <path d="M0,0 L400,0 L400,52 Q305,68 205,49 Q100,30 0,51 Z" fill="url(#idTchTopGrad)"/>
  <path d="M0,6 Q110,18 220,7 Q320,-2 400,10 L400,0 L0,0 Z" fill="#ffffff" fill-opacity="0.14"/>
  <path d="M0,48 Q105,29 208,47 Q308,64 400,48 L400,52 Q305,68 205,49 Q100,30 0,51 Z" fill="#ffffff" fill-opacity="0.5"/>
</svg>`;

export const STUDENT_BOTTOM_WAVE_SVG = `<svg viewBox="0 0 400 44" width="100%" height="100%" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="idStuBotGrad" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#0044b3"/>
      <stop offset="50%" stop-color="#0b7bf0"/>
      <stop offset="100%" stop-color="#0358c9"/>
    </linearGradient>
  </defs>
  <path d="M0,12 Q95,2 198,16 Q300,29 400,8 L400,44 L0,44 Z" fill="#60a5fa" fill-opacity="0.45"/>
  <path d="M0,16 Q95,6 198,20 Q300,33 400,12 L400,44 L0,44 Z" fill="url(#idStuBotGrad)"/>
  <path d="M0,16 Q95,6 198,20 Q300,33 400,12 L400,15 Q300,36 198,23 Q95,9 0,19 Z" fill="#bae6fd" fill-opacity="0.65"/>
</svg>`;

export const TEACHER_BOTTOM_WAVE_SVG = `<svg viewBox="0 0 400 44" width="100%" height="100%" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="idTchBotGrad" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#045d2c"/>
      <stop offset="50%" stop-color="#10a44a"/>
      <stop offset="100%" stop-color="#077434"/>
    </linearGradient>
  </defs>
  <path d="M0,12 Q95,2 198,16 Q300,29 400,8 L400,44 L0,44 Z" fill="#86efac" fill-opacity="0.5"/>
  <path d="M0,16 Q95,6 198,20 Q300,33 400,12 L400,44 L0,44 Z" fill="url(#idTchBotGrad)"/>
  <path d="M0,16 Q95,6 198,20 Q300,33 400,12 L400,15 Q300,36 198,23 Q95,9 0,19 Z" fill="#bbf7d0" fill-opacity="0.7"/>
</svg>`;

export const THAI_TEMPLE_WATERMARK_SVG = `<svg viewBox="0 0 240 160" width="100%" height="100%" preserveAspectRatio="xMinYMax meet" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="idTempleGrad" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#60a5fa" stop-opacity="0.34"/>
      <stop offset="100%" stop-color="#1d4ed8" stop-opacity="0.22"/>
    </linearGradient>
  </defs>
  <!-- Distant cloud & skyline -->
  <ellipse cx="75" cy="98" rx="70" ry="26" fill="#93c5fd" fill-opacity="0.16"/>
  <!-- Left Chedi Spire -->
  <path d="M34,155 L34,124 L26,124 L31,110 L29,110 L35,92 L37,70 L39,92 L45,110 L43,110 L48,124 L40,124 L40,155 Z" fill="url(#idTempleGrad)"/>
  <!-- Main Ubosot / Thai Gable Pavilion -->
  <path d="M46,155 L46,118 L54,112 L52,112 L68,94 L80,82 L82,66 L84,82 L96,94 L112,112 L110,112 L118,118 L118,155 Z" fill="url(#idTempleGrad)"/>
  <!-- Secondary Tiered Roof -->
  <path d="M62,155 L62,126 L70,121 L82,108 L94,121 L102,126 L102,155 Z" fill="#3b82f6" fill-opacity="0.18"/>
  <!-- Chofa finials & pillars -->
  <rect x="60" y="128" width="4" height="27" fill="#ffffff" fill-opacity="0.24"/>
  <rect x="74" y="128" width="4" height="27" fill="#ffffff" fill-opacity="0.24"/>
  <rect x="86" y="128" width="4" height="27" fill="#ffffff" fill-opacity="0.24"/>
  <rect x="100" y="128" width="4" height="27" fill="#ffffff" fill-opacity="0.24"/>
  <!-- Right Prang / Chedi -->
  <path d="M122,155 L122,128 L116,128 L124,104 L129,82 L134,104 L142,128 L136,128 L136,155 Z" fill="url(#idTempleGrad)"/>
  <!-- Soft diagonal light rays top-right -->
  <polygon points="150,0 190,0 240,85 240,120" fill="#bae6fd" fill-opacity="0.16"/>
  <polygon points="195,0 225,0 240,45 240,70" fill="#e0f2fe" fill-opacity="0.22"/>
</svg>`;

export const GREEN_FOLIAGE_BG_SVG = `<svg viewBox="0 0 260 190" width="100%" height="100%" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <radialGradient id="idBokeh1" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#fef9c3" stop-opacity="0.72"/>
      <stop offset="100%" stop-color="#86efac" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="idBokeh2" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#ffffff" stop-opacity="0.65"/>
      <stop offset="100%" stop-color="#4ade80" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="idLeafGrad1" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#4ade80" stop-opacity="0.45"/>
      <stop offset="100%" stop-color="#15803d" stop-opacity="0.32"/>
    </linearGradient>
    <linearGradient id="idLeafGrad2" x1="0%" y1="100%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#86efac" stop-opacity="0.5"/>
      <stop offset="100%" stop-color="#16a34a" stop-opacity="0.28"/>
    </linearGradient>
  </defs>
  <!-- Sunlit bokeh orbs -->
  <circle cx="222" cy="46" r="34" fill="url(#idBokeh1)"/>
  <circle cx="195" cy="75" r="24" fill="url(#idBokeh2)"/>
  <circle cx="238" cy="112" r="28" fill="url(#idBokeh1)"/>
  <circle cx="176" cy="42" r="16" fill="url(#idBokeh2)"/>
  <circle cx="38" cy="152" r="32" fill="url(#idBokeh1)"/>
  <!-- Right sunlit leaves -->
  <path d="M260,26 Q216,32 198,66 Q234,74 260,48 Z" fill="url(#idLeafGrad1)"/>
  <path d="M260,64 Q224,72 210,104 Q242,108 260,88 Z" fill="url(#idLeafGrad2)"/>
  <path d="M260,102 Q212,118 196,154 Q236,158 260,136 Z" fill="url(#idLeafGrad1)"/>
  <path d="M260,142 Q228,152 218,178 Q246,184 260,168 Z" fill="url(#idLeafGrad2)"/>
  <!-- Left subtle leaves behind book stack -->
  <path d="M0,126 Q32,128 48,156 Q18,166 0,152 Z" fill="url(#idLeafGrad2)"/>
  <path d="M12,162 Q42,146 66,166 Q44,186 12,182 Z" fill="url(#idLeafGrad1)"/>
</svg>`;

export const GOLD_LAUREL_WREATH_SVG = `<svg viewBox="0 0 120 124" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="idLaurelGold" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#fef08a"/>
      <stop offset="45%" stop-color="#eab308"/>
      <stop offset="100%" stop-color="#b45309"/>
    </linearGradient>
    <linearGradient id="idLaurelHi" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#fef9c3"/>
      <stop offset="100%" stop-color="#f59e0b"/>
    </linearGradient>
  </defs>
  <!-- Left branch stem -->
  <path d="M52,114 Q16,102 10,64 Q7,34 22,14" fill="none" stroke="#b45309" stroke-width="2" stroke-linecap="round"/>
  <!-- Left outer leaves -->
  <path d="M18,22 Q8,18 6,8 Q17,11 18,22 Z" fill="url(#idLaurelHi)"/>
  <path d="M13,36 Q3,31 2,21 Q13,25 13,36 Z" fill="url(#idLaurelGold)"/>
  <path d="M10,51 Q0,46 1,35 Q11,40 10,51 Z" fill="url(#idLaurelHi)"/>
  <path d="M10,66 Q0,62 2,51 Q12,56 10,66 Z" fill="url(#idLaurelGold)"/>
  <path d="M13,81 Q3,79 5,68 Q15,72 13,81 Z" fill="url(#idLaurelHi)"/>
  <path d="M20,95 Q9,96 10,85 Q21,87 20,95 Z" fill="url(#idLaurelGold)"/>
  <path d="M31,106 Q20,111 19,100 Q30,99 31,106 Z" fill="url(#idLaurelHi)"/>
  <!-- Left inner leaves -->
  <path d="M19,24 Q24,14 31,12 Q28,22 19,24 Z" fill="url(#idLaurelGold)"/>
  <path d="M14,38 Q20,29 27,27 Q23,37 14,38 Z" fill="url(#idLaurelHi)"/>
  <path d="M11,53 Q18,45 25,44 Q20,53 11,53 Z" fill="url(#idLaurelGold)"/>
  <path d="M12,68 Q19,61 25,62 Q20,70 12,68 Z" fill="url(#idLaurelHi)"/>
  <path d="M16,83 Q24,78 29,80 Q23,87 16,83 Z" fill="url(#idLaurelGold)"/>
  <path d="M24,96 Q33,93 38,97 Q30,101 24,96 Z" fill="url(#idLaurelHi)"/>

  <!-- Right branch stem -->
  <path d="M68,114 Q104,102 110,64 Q113,34 98,14" fill="none" stroke="#b45309" stroke-width="2" stroke-linecap="round"/>
  <!-- Right outer leaves -->
  <path d="M102,22 Q112,18 114,8 Q103,11 102,22 Z" fill="url(#idLaurelHi)"/>
  <path d="M107,36 Q117,31 118,21 Q107,25 107,36 Z" fill="url(#idLaurelGold)"/>
  <path d="M110,51 Q120,46 119,35 Q109,40 110,51 Z" fill="url(#idLaurelHi)"/>
  <path d="M110,66 Q120,62 118,51 Q108,56 110,66 Z" fill="url(#idLaurelGold)"/>
  <path d="M107,81 Q117,79 115,68 Q105,72 107,81 Z" fill="url(#idLaurelHi)"/>
  <path d="M100,95 Q111,96 110,85 Q99,87 100,95 Z" fill="url(#idLaurelGold)"/>
  <path d="M89,106 Q100,111 101,100 Q90,99 89,106 Z" fill="url(#idLaurelHi)"/>
  <!-- Right inner leaves -->
  <path d="M101,24 Q96,14 89,12 Q92,22 101,24 Z" fill="url(#idLaurelGold)"/>
  <path d="M106,38 Q100,29 93,27 Q97,37 106,38 Z" fill="url(#idLaurelHi)"/>
  <path d="M109,53 Q102,45 95,44 Q100,53 109,53 Z" fill="url(#idLaurelGold)"/>
  <path d="M108,68 Q101,61 95,62 Q100,70 108,68 Z" fill="url(#idLaurelHi)"/>
  <path d="M104,83 Q96,78 91,80 Q97,87 104,83 Z" fill="url(#idLaurelGold)"/>
  <path d="M96,96 Q87,93 82,97 Q90,101 96,96 Z" fill="url(#idLaurelHi)"/>
</svg>`;

export const GOLD_TROPHY_RIBBON_SVG = `<svg viewBox="0 0 110 130" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="idTrophyCup" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#b45309"/>
      <stop offset="28%" stop-color="#fde047"/>
      <stop offset="52%" stop-color="#fef9c3"/>
      <stop offset="76%" stop-color="#eab308"/>
      <stop offset="100%" stop-color="#92400e"/>
    </linearGradient>
    <linearGradient id="idTrophyRim" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#f59e0b"/>
      <stop offset="50%" stop-color="#fef08a"/>
      <stop offset="100%" stop-color="#b45309"/>
    </linearGradient>
    <linearGradient id="idTrophyBase" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#78350f"/>
      <stop offset="50%" stop-color="#451a03"/>
      <stop offset="100%" stop-color="#1c0a00"/>
    </linearGradient>
  </defs>
  <!-- Left & Right Handles -->
  <path d="M30,28 C12,28 11,56 29,60" fill="none" stroke="url(#idTrophyRim)" stroke-width="5.5" stroke-linecap="round"/>
  <path d="M30,28 C15,28 14,53 29,57" fill="none" stroke="#fef9c3" stroke-width="1.5" stroke-linecap="round"/>
  <path d="M80,28 C98,28 99,56 81,60" fill="none" stroke="url(#idTrophyRim)" stroke-width="5.5" stroke-linecap="round"/>
  <path d="M80,28 C95,28 96,53 81,57" fill="none" stroke="#fef9c3" stroke-width="1.5" stroke-linecap="round"/>
  <!-- Cup Body -->
  <path d="M27,20 L83,20 C82,53 69,71 55,76 C41,71 28,53 27,20 Z" fill="url(#idTrophyCup)"/>
  <ellipse cx="55" cy="20" rx="28" ry="5.5" fill="url(#idTrophyRim)"/>
  <ellipse cx="55" cy="20" rx="23" ry="3.2" fill="#92400e" fill-opacity="0.5"/>
  <!-- Cup vertical glossy flare -->
  <path d="M40,25 C41,45 45,60 49,68 C46,61 45,45 45,25 Z" fill="#ffffff" fill-opacity="0.55"/>
  <!-- Stem -->
  <path d="M49,75 L61,75 L59,95 L65,102 L45,102 L51,95 Z" fill="url(#idTrophyCup)"/>
  <ellipse cx="55" cy="84" rx="8" ry="3.2" fill="url(#idTrophyRim)"/>
  <!-- Thai Tricolor Flowing Ribbon tied around stem -->
  <g>
    <!-- Left Ribbon Tail -->
    <path d="M51,83 Q34,94 25,118 L34,120 Q41,99 54,87 Z" fill="#dc2626"/>
    <path d="M53,84 Q38,96 31,119 L37,120 Q43,99 54,87 Z" fill="#ffffff"/>
    <path d="M54,85 Q41,97 35,120 L39,120 Q44,99 55,88 Z" fill="#1e3a8a"/>
    <!-- Right Ribbon Tail -->
    <path d="M59,83 Q76,94 85,118 L76,120 Q69,99 56,87 Z" fill="#dc2626"/>
    <path d="M57,84 Q72,96 79,119 L73,120 Q67,99 56,87 Z" fill="#ffffff"/>
    <path d="M56,85 Q69,97 75,120 L71,120 Q66,99 55,88 Z" fill="#1e3a8a"/>
    <!-- Center Ribbon Knot -->
    <ellipse cx="55" cy="85" rx="8.5" ry="4.5" fill="#dc2626" stroke="#ffffff" stroke-width="1"/>
    <ellipse cx="55" cy="85" rx="4.5" ry="2.6" fill="#1e3a8a"/>
  </g>
  <!-- Stepped Pedestal Base -->
  <rect x="40" y="102" width="30" height="5" rx="1.5" fill="url(#idTrophyRim)"/>
  <path d="M35,107 L75,107 L79,122 L31,122 Z" fill="url(#idTrophyBase)"/>
  <!-- Gold nameplate on base -->
  <rect x="43" y="111" width="24" height="7" rx="1" fill="url(#idTrophyRim)"/>
  <!-- Sparkles -->
  <path d="M24,14 L26,18 L30,20 L26,22 L24,26 L22,22 L18,20 L22,18 Z" fill="#ffffff"/>
  <path d="M84,12 L85.5,15.5 L89,17 L85.5,18.5 L84,22 L82.5,18.5 L79,17 L82.5,15.5 Z" fill="#fef08a"/>
  <circle cx="55" cy="11" r="2.2" fill="#ffffff"/>
</svg>`;

export const BOOKS_STACK_SVG = `<svg viewBox="0 0 110 76" width="100%" height="100%" preserveAspectRatio="xMinYMax meet" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="idBookRed" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#be123c"/>
      <stop offset="100%" stop-color="#f43f5e"/>
    </linearGradient>
    <linearGradient id="idBookBlue" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#0369a1"/>
      <stop offset="100%" stop-color="#38bdf8"/>
    </linearGradient>
    <linearGradient id="idBookGreen" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#15803d"/>
      <stop offset="100%" stop-color="#4ade80"/>
    </linearGradient>
    <linearGradient id="idBookPages" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#ffffff"/>
      <stop offset="100%" stop-color="#e2e8f0"/>
    </linearGradient>
  </defs>
  <!-- Bottom Red Book -->
  <path d="M8,54 L66,48 L96,57 L36,65 Z" fill="url(#idBookRed)"/>
  <path d="M8,54 L36,65 L36,73 L8,62 Z" fill="#9f1239"/>
  <path d="M36,65 L96,57 L96,65 L36,73 Z" fill="url(#idBookPages)"/>
  <path d="M36,71 L96,63 L96,66 L36,74 Z" fill="#881337"/>
  <!-- Middle Blue Book -->
  <path d="M12,43 L68,38 L95,46 L39,53 Z" fill="url(#idBookBlue)"/>
  <path d="M12,43 L39,53 L39,60 L12,50 Z" fill="#075985"/>
  <path d="M39,53 L95,46 L95,53 L39,60 Z" fill="url(#idBookPages)"/>
  <path d="M39,58 L95,51 L95,54 L39,61 Z" fill="#0c4a6e"/>
  <!-- Upper Green Book -->
  <path d="M16,32 L70,27 L92,35 L38,41 Z" fill="url(#idBookGreen)"/>
  <path d="M16,32 L38,41 L38,47 L16,38 Z" fill="#166534"/>
  <path d="M38,41 L92,35 L92,41 L38,47 Z" fill="url(#idBookPages)"/>
  <!-- Open Book on top -->
  <path d="M16,25 Q34,15 51,24 Q69,14 89,22 L84,34 Q67,27 51,36 Q34,27 20,35 Z" fill="#f59e0b"/>
  <!-- Open Book Left Page -->
  <path d="M21,21 Q36,10 51,21 L51,33 Q36,24 21,31 Z" fill="#ffffff" stroke="#cbd5e1" stroke-width="0.6"/>
  <!-- Open Book Right Page -->
  <path d="M51,21 Q67,9 84,18 L82,30 Q67,23 51,33 Z" fill="#f8fafc" stroke="#cbd5e1" stroke-width="0.6"/>
  <!-- Page lines -->
  <path d="M27,21 Q38,16 47,22 M27,25 Q38,20 47,26 M55,22 Q67,15 77,19 M55,26 Q67,19 77,23" fill="none" stroke="#94a3b8" stroke-width="0.9" stroke-linecap="round"/>
  <!-- Sparkles -->
  <path d="M88,12 L89.5,15 L93,16.5 L89.5,18 L88,21 L86.5,18 L83,16.5 L86.5,15 Z" fill="#fef08a"/>
  <circle cx="14" cy="18" r="2" fill="#ffffff" fill-opacity="0.85"/>
</svg>`;

export const MINI_TROPHY_ICON_SVG = `<svg viewBox="0 0 32 32" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="idMiniCup" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#fef08a"/>
      <stop offset="50%" stop-color="#eab308"/>
      <stop offset="100%" stop-color="#b45309"/>
    </linearGradient>
  </defs>
  <circle cx="16" cy="16" r="15" fill="#eff6ff" stroke="#bfdbfe" stroke-width="1.5"/>
  <path d="M9,10 C5,10 5,17 9,18 M23,10 C27,10 27,17 23,18" fill="none" stroke="#eab308" stroke-width="2" stroke-linecap="round"/>
  <path d="M9,8 L23,8 C22.5,16 19,20 16,21 C13,20 9.5,16 9,8 Z" fill="url(#idMiniCup)"/>
  <rect x="14.5" y="20" width="3" height="4" fill="#d97706"/>
  <rect x="11" y="24" width="10" height="3" rx="1" fill="#78350f"/>
</svg>`;

export const MINI_TEACHER_ICON_SVG = `<svg viewBox="0 0 32 32" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
  <circle cx="16" cy="16" r="15" fill="#ecfdf5" stroke="#a7f3d0" stroke-width="1.5"/>
  <!-- Hair & Head -->
  <circle cx="16" cy="12" r="5" fill="#fbd38d"/>
  <path d="M11,11.5 C11,7.5 21,7.5 21,11.5 C20,9.5 12,9.5 11,11.5 Z" fill="#1e293b"/>
  <!-- Shirt & Tie -->
  <path d="M8,27 C8,21 12,18.5 16,18.5 C20,18.5 24,21 24,27 Z" fill="#16a34a"/>
  <path d="M14,18.5 L16,22.5 L18,18.5 Z" fill="#ffffff"/>
  <path d="M15.4,20 L16,26 L16.6,20 Z" fill="#065f46"/>
</svg>`;

export const PHOTO_SILHOUETTE_SVG = `<svg viewBox="0 0 80 96" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="idPhotoBg" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#dbeafe"/>
      <stop offset="100%" stop-color="#eff6ff"/>
    </linearGradient>
    <linearGradient id="idSilhouette" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#93c5fd"/>
      <stop offset="100%" stop-color="#60a5fa"/>
    </linearGradient>
  </defs>
  <rect width="80" height="96" fill="url(#idPhotoBg)"/>
  <circle cx="40" cy="36" r="14" fill="url(#idSilhouette)"/>
  <path d="M15,82 C15,62 25,54 40,54 C55,54 65,62 65,82 Z" fill="url(#idSilhouette)"/>
</svg>`;
