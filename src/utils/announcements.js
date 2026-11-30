export const NEWS_CATEGORIES = {
  urgent: {
    id: 'urgent',
    label: 'ประกาศด่วน',
    badge: 'bg-rose-500 text-white',
    softBg: 'bg-rose-50/75 border-rose-200/80',
    text: 'text-rose-700',
    dot: 'bg-rose-500',
  },
  schedule: {
    id: 'schedule',
    label: 'กำหนดการ',
    badge: 'bg-blue-600 text-white',
    softBg: 'bg-blue-50/75 border-blue-200/80',
    text: 'text-blue-700',
    dot: 'bg-blue-600',
  },
  rules: {
    id: 'rules',
    label: 'ระเบียบการ',
    badge: 'bg-emerald-600 text-white',
    softBg: 'bg-emerald-50/75 border-emerald-200/80',
    text: 'text-emerald-700',
    dot: 'bg-emerald-600',
  },
  general: {
    id: 'general',
    label: 'ประชาสัมพันธ์',
    badge: 'bg-violet-600 text-white',
    softBg: 'bg-violet-50/75 border-violet-200/80',
    text: 'text-violet-700',
    dot: 'bg-violet-600',
  },
};

export function getEffectiveAnnouncements(settings, compCount = 209, groupCount = 21) {
  const custom = settings?.announcements;
  if (Array.isArray(custom) && custom.length > 0) {
    return [...custom].sort((a, b) => {
      if (Boolean(a.pinned) !== Boolean(b.pinned)) {
        return a.pinned ? -1 : 1;
      }
      const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return timeB - timeA;
    });
  }

  const networkDate = settings?.networkDate || '๑ – ๑๐ พฤศจิกายน ๒๕๖๙';
  const districtDate = settings?.districtDate || '๑๔ – ๑๗ พฤศจิกายน ๒๕๖๙';

  return [
    {
      id: 'default-1',
      category: 'urgent',
      pinned: true,
      title: 'แนวทางการสมัครและคัดเลือกตัวแทนระดับศูนย์เครือข่าย',
      summary:
        'โรงเรียนลงทะเบียนได้ 1 ทีมต่อรายการ (ห้ามสมัครซ้ำ) และเฉพาะทีมชนะเลิศอันดับ 1 จะได้รับการโอนสิทธิ์เข้าสู่ระดับเขตพื้นที่',
      content:
        '1. โรงเรียนในสังกัดกลุ่มเครือข่ายต้องลงทะเบียนเข้าแข่งขันในศูนย์เครือข่ายของตนเองเท่านั้น\n2. สามารถส่งรายชื่อเข้าแข่งขันได้ 1 ทีมต่อ 1 รายการ (ระบบป้องกันการสมัครซ้ำอัตโนมัติ)\n3. เมื่อแข่งขันระดับศูนย์เครือข่ายเสร็จสิ้น แอดมินกลุ่มเครือข่ายจะบันทึกคะแนนและโอนรายชื่อเฉพาะโรงเรียนที่ได้รางวัลชนะเลิศอันดับ 1 เข้าสู่ระดับเขตพื้นที่การศึกษา\n4. โรงเรียนตัวแทนที่ได้รับการโอนข้อมูลเข้าสู่ระดับเขตแล้ว สามารถปรับปรุงแก้ไขรายชื่อนักเรียนและครูผู้ฝึกสอนได้ก่อนการแข่งขันระดับเขตพื้นที่',
      date: 'ล่าสุด',
      actionPath: '/register',
      actionLabel: 'ไปหน้าลงทะเบียน',
      createdAt: '2026-11-01T09:00:00.000Z',
    },
    {
      id: 'default-2',
      category: 'schedule',
      pinned: false,
      title: 'กำหนดการแข่งขันศิลปหัตถกรรมนักเรียน ครั้งที่ ๗๔',
      summary: `ระดับศูนย์เครือข่าย: ${networkDate} • ระดับเขตพื้นที่การศึกษา: ${districtDate}`,
      content: `กำหนดการดำเนินงานการแข่งขันศิลปหัตถกรรมนักเรียน ครั้งที่ ๗๔ สำนักงานเขตพื้นที่การศึกษาประถมศึกษายโสธร เขต 1\n\n• การแข่งขันระดับศูนย์เครือข่าย: ${networkDate}\n• การแข่งขันระดับเขตพื้นที่การศึกษา: ${districtDate}\n\nหมายเหตุ: ระบบจะเปิดเข้าสู่การ์ดการแข่งขันระดับเขตพื้นที่อัตโนมัติเมื่อแอดมินระดับเขตพื้นที่เปิดดำเนินการ`,
      date: 'กำหนดการ',
      actionPath: '/competitions',
      actionLabel: 'ดูรายการแข่งขัน',
      createdAt: '2026-11-01T08:00:00.000Z',
    },
    {
      id: 'default-3',
      category: 'rules',
      pinned: false,
      title: `ตรวจสอบรายการแข่งขันและเกณฑ์การตัดสิน (${compCount} รายการ • ${groupCount} หมวดหมู่)`,
      summary:
        'ตรวจสอบเกณฑ์ระดับชั้น โควตานักเรียน-ครูผู้ฝึกสอน และรายการที่เขตพื้นที่เปิดรับสมัครตรงได้ทันที',
      content: `สามารถเรียกดูรายการแข่งขันทั้งหมด ${compCount} รายการ แยกตาม ${groupCount} กลุ่มสาระ/หมวดหมู่ พร้อมตรวจสอบ:\n• ระดับชั้นที่เปิดรับ (ล็อกตามเกณฑ์ของแต่ละรายการ)\n• จำนวนโควตานักเรียนและครูผู้ฝึกสอนต่อทีม\n• รายการที่เขตพื้นที่เปิดรับสมัครตรงเพิ่มเติม (กรณีไม่มีตัวแทนจากเครือข่าย)`,
      date: 'เอกสาร/เกณฑ์',
      actionPath: '/categories',
      actionLabel: 'ดูหมวดหมู่ทั้งหมด',
      createdAt: '2026-11-01T07:00:00.000Z',
    },
  ];
}
