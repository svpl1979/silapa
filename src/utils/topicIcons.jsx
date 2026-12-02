import React from 'react';
import {
  Palette,
  Music,
  Briefcase,
  Laptop,
  Bot,
  BookOpen,
  Calculator,
  Atom,
  Globe,
  Landmark,
  Compass,
  Heart,
  Trophy,
  Award,
  Sparkles,
  Download,
  Users,
  UserPlus,
  CheckCircle,
  Home,
  Layers,
  Settings,
  Building,
  Building2,
  School,
  UserCheck,
  ShieldCheck,
  UserCog,
  FileCheck,
  Calendar,
  MapPin,
  Flame,
  Star,
  Activity,
  Languages,
  Send
} from 'lucide-react';

/**
 * Metadata & modern color schemes for Arts & Crafts Subject Categories (กลุ่มสาระการแข่งขัน)
 */
export const CATEGORY_META_MAP = {
  // ── 15 หมวดหมู่หลัก (ผนวกรายการจังหวัดยโสธร + north.compet.site/180075) ──
  'กิจกรรมปฐมวัย': {
    icon: Star,
    gradient: 'from-amber-400 via-orange-400 to-pink-500',
    bgLight: 'bg-amber-50',
    border: 'border-amber-200',
    text: 'text-amber-700',
    badge: 'bg-amber-100 text-amber-800',
    shadow: 'shadow-amber-500/25',
    labelShort: 'ปฐมวัย',
    description: 'การปั้นดินน้ำมัน และสร้างภาพด้วยการฉีก ตัด ปะ กระดาษ'
  },
  'ภาษาไทย': {
    icon: BookOpen,
    gradient: 'from-red-500 via-rose-500 to-orange-500',
    bgLight: 'bg-red-50',
    border: 'border-red-200',
    text: 'text-red-600',
    badge: 'bg-red-100 text-red-700',
    shadow: 'shadow-red-500/25',
    labelShort: 'ภาษาไทย',
    description: 'คัดลายมือ วรรณกรรมพิจารณ์ พินิจวรรณคดี อาขยาน และต่อคำศัพท์'
  },
  'คณิตศาสตร์': {
    icon: Calculator,
    gradient: 'from-indigo-500 via-blue-600 to-sky-500',
    bgLight: 'bg-indigo-50',
    border: 'border-indigo-200',
    text: 'text-indigo-600',
    badge: 'bg-indigo-100 text-indigo-700',
    shadow: 'shadow-indigo-500/25',
    labelShort: 'คณิตศาสตร์',
    description: 'อัจฉริยภาพทางคณิตศาสตร์ คิดเลขเร็ว เอแม็ท ซูโดกุ และสูตรคูณเร็ว'
  },
  'วิทยาศาสตร์': {
    icon: Atom,
    gradient: 'from-cyan-500 via-sky-500 to-blue-600',
    bgLight: 'bg-cyan-50',
    border: 'border-cyan-200',
    text: 'text-cyan-600',
    badge: 'bg-cyan-100 text-cyan-700',
    shadow: 'shadow-cyan-500/25',
    labelShort: 'วิทยาศาสตร์',
    description: 'อัจฉริยภาพทางวิทยาศาสตร์ โครงงานทดลอง และสิ่งประดิษฐ์ทางวิทยาศาสตร์'
  },
  'สังคมศึกษา ศาสนา และวัฒนธรรม': {
    icon: Landmark,
    gradient: 'from-yellow-500 via-amber-500 to-orange-600',
    bgLight: 'bg-yellow-50',
    border: 'border-yellow-200',
    text: 'text-yellow-700',
    badge: 'bg-yellow-100 text-yellow-800',
    shadow: 'shadow-yellow-500/25',
    labelShort: 'สังคมศึกษาฯ',
    description: 'เพลงคุณธรรม การประกวดภาพยนตร์สั้น และมารยาทไทย'
  },
  'ภาษาต่างประเทศ': {
    icon: Globe,
    gradient: 'from-sky-500 via-teal-500 to-emerald-500',
    bgLight: 'bg-sky-50',
    border: 'border-sky-200',
    text: 'text-sky-600',
    badge: 'bg-sky-100 text-sky-700',
    shadow: 'shadow-sky-500/25',
    labelShort: 'ภาษาต่างประเทศ',
    description: 'Impromptu Speech, Story Telling และเขียนเรื่องสั้นภาษาอังกฤษ'
  },
  'ภาษาต่างประเทศที่ ๒': {
    icon: Languages,
    gradient: 'from-teal-500 via-emerald-500 to-green-600',
    bgLight: 'bg-teal-50',
    border: 'border-teal-200',
    text: 'text-teal-600',
    badge: 'bg-teal-100 text-teal-700',
    shadow: 'shadow-teal-500/25',
    labelShort: 'ภาษาต่างประเทศที่ ๒',
    description: 'ทักษะการพูด เล่าเรื่องจากภาพ ภาษาจีน และละครสั้นภาษาญี่ปุ่น'
  },
  'คอมพิวเตอร์': {
    icon: Laptop,
    gradient: 'from-blue-500 via-cyan-500 to-teal-500',
    bgLight: 'bg-blue-50',
    border: 'border-blue-200',
    text: 'text-blue-600',
    badge: 'bg-blue-100 text-blue-700',
    shadow: 'shadow-blue-500/25',
    labelShort: 'คอมพิวเตอร์',
    description: 'การ์ตูน Comic/2D Animation, Motion Infographic, Webpage และซอฟต์แวร์'
  },
  'สุขศึกษาและพลศึกษา': {
    icon: Activity,
    gradient: 'from-lime-500 via-emerald-500 to-green-600',
    bgLight: 'bg-lime-50',
    border: 'border-lime-200',
    text: 'text-lime-700',
    badge: 'bg-lime-100 text-lime-800',
    shadow: 'shadow-lime-500/25',
    labelShort: 'สุขศึกษาฯ',
    description: 'แอโรบิก คีตมวยไทย คีตศิลป์มวยไทย และตอบปัญหาสุขศึกษาฯ'
  },
  'ศิลปะ สาระทัศนศิลป์': {
    icon: Palette,
    gradient: 'from-pink-500 via-rose-500 to-red-500',
    bgLight: 'bg-rose-50',
    border: 'border-rose-200',
    text: 'text-rose-600',
    badge: 'bg-rose-100 text-rose-700',
    shadow: 'shadow-rose-500/25',
    labelShort: 'ทัศนศิลป์',
    description: 'จิตรกรรมเทคนิคผสม วาดภาพระบายสี ภาพไทยประเพณี วาดเส้น และประติมากรรม'
  },
  'ศิลปะ สาระดนตรี': {
    icon: Music,
    gradient: 'from-purple-500 via-violet-500 to-indigo-600',
    bgLight: 'bg-purple-50',
    border: 'border-purple-200',
    text: 'text-purple-600',
    badge: 'bg-purple-100 text-purple-700',
    shadow: 'shadow-purple-500/25',
    labelShort: 'สาระดนตรี',
    description: 'ดนตรีไทย-สากล ขับร้อง วงสตริง ขับขานประสานเสียง และดนตรีพื้นเมืองอีสาน'
  },
  'ศิลปะ สาระนาฏศิลป์': {
    icon: Sparkles,
    gradient: 'from-violet-500 via-fuchsia-500 to-pink-500',
    bgLight: 'bg-violet-50',
    border: 'border-violet-200',
    text: 'text-violet-600',
    badge: 'bg-violet-100 text-violet-700',
    shadow: 'shadow-violet-500/25',
    labelShort: 'นาฏศิลป์',
    description: 'รำวงมาตรฐาน ระบำมาตรฐาน นาฏศิลป์ไทยอนุรักษ์-สร้างสรรค์ ตลก และมายากล'
  },
  'การงานอาชีพ': {
    icon: Briefcase,
    gradient: 'from-amber-500 via-orange-500 to-amber-600',
    bgLight: 'bg-amber-50',
    border: 'border-amber-200',
    text: 'text-amber-600',
    badge: 'bg-amber-100 text-amber-700',
    shadow: 'shadow-amber-500/25',
    labelShort: 'การงานอาชีพ',
    description: 'งานประดิษฐ์ จักสานไม้ไผ่ ดอกไม้ใบตอง สวนถาด แปรรูปอาหาร และแกะสลัก'
  },
  'กิจกรรมพัฒนาผู้เรียน': {
    icon: Compass,
    gradient: 'from-emerald-600 via-green-600 to-teal-700',
    bgLight: 'bg-green-50',
    border: 'border-green-200',
    text: 'text-green-700',
    badge: 'bg-green-100 text-green-800',
    shadow: 'shadow-green-500/25',
    labelShort: 'พัฒนาผู้เรียน',
    description: 'การจัดทำหนังสือเล่มเล็ก และกิจกรรมพัฒนาผู้เรียน'
  },
  'กลุ่มการศึกษาพิเศษ (โรงเรียนเรียนรวม)': {
    icon: Heart,
    gradient: 'from-fuchsia-500 via-pink-500 to-rose-500',
    bgLight: 'bg-fuchsia-50',
    border: 'border-fuchsia-200',
    text: 'text-fuchsia-600',
    badge: 'bg-fuchsia-100 text-fuchsia-700',
    shadow: 'shadow-fuchsia-500/25',
    labelShort: 'การศึกษาพิเศษ',
    description: 'วาดภาพระบายสี หนังสือเล่มเล็ก และขับร้องเพลงไทยลูกทุ่ง (เรียนรวม)'
  },

  // ── 21 หมวดหมู่ สพป. (ปฐมวัย - ประถมศึกษา - ม.ต้น) ──
  'วิทยาศาสตร์และเทคโนโลยี': {
    icon: Atom,
    gradient: 'from-cyan-500 via-sky-500 to-blue-600',
    bgLight: 'bg-cyan-50',
    border: 'border-cyan-200',
    text: 'text-cyan-700',
    badge: 'bg-cyan-100 text-cyan-800',
    shadow: 'shadow-cyan-500/25',
    labelShort: 'วิทยาศาสตร์ฯ',
    description: 'อัจฉริยภาพทางวิทยาศาสตร์ โครงงานทดลอง สิ่งประดิษฐ์ และเครื่องร่อน'
  },
  'สังคมศึกษา ศาสนาและวัฒนธรรม': {
    icon: Landmark,
    gradient: 'from-yellow-500 via-amber-500 to-orange-600',
    bgLight: 'bg-yellow-50',
    border: 'border-yellow-200',
    text: 'text-yellow-700',
    badge: 'bg-yellow-100 text-yellow-800',
    shadow: 'shadow-yellow-500/25',
    labelShort: 'สังคมศึกษาฯ',
    description: 'มรรยาทไทย สวดมนต์หมู่ เล่านิทานคุณธรรม เพลงคุณธรรม และภาพยนตร์สั้น'
  },
  'สุขศึกษา และพลศึกษา': {
    icon: Activity,
    gradient: 'from-lime-500 via-emerald-500 to-green-600',
    bgLight: 'bg-lime-50',
    border: 'border-lime-200',
    text: 'text-lime-700',
    badge: 'bg-lime-100 text-lime-800',
    shadow: 'shadow-lime-500/25',
    labelShort: 'สุขศึกษาฯ',
    description: 'แอโรบิก คีตมวยไทย และตอบปัญหาสุขศึกษาและพลศึกษา'
  },
  'ศิลปะ-ทัศนศิลป์': {
    icon: Palette,
    gradient: 'from-pink-500 via-rose-500 to-red-500',
    bgLight: 'bg-rose-50',
    border: 'border-rose-200',
    text: 'text-rose-600',
    badge: 'bg-rose-100 text-rose-700',
    shadow: 'shadow-rose-500/25',
    labelShort: 'ทัศนศิลป์',
    description: 'วาดภาพระบายสี ปั้นดินน้ำมัน ประติมากรรม เขียนภาพไทย และจิตรกรรม'
  },
  'ศิลปะ-ดนตรี': {
    icon: Music,
    gradient: 'from-purple-500 via-violet-500 to-indigo-600',
    bgLight: 'bg-purple-50',
    border: 'border-purple-200',
    text: 'text-purple-600',
    badge: 'bg-purple-100 text-purple-700',
    shadow: 'shadow-purple-500/25',
    labelShort: 'ดนตรี',
    description: 'ขับร้องเพลงไทยลูกทุ่ง ลูกกรุง สากล ดนตรีไทย วงสตริง และดุริยางค์'
  },
  'ศิลปะ-นาฏศิลป์': {
    icon: Sparkles,
    gradient: 'from-violet-500 via-fuchsia-500 to-pink-500',
    bgLight: 'bg-violet-50',
    border: 'border-violet-200',
    text: 'text-violet-600',
    badge: 'bg-violet-100 text-violet-700',
    shadow: 'shadow-violet-500/25',
    labelShort: 'นาฏศิลป์',
    description: 'รำวงมาตรฐาน ระบำมาตรฐาน นาฏศิลป์ไทยอนุรักษ์ และนาฏศิลป์สร้างสรรค์'
  },
  'หุ่นยนต์': {
    icon: Bot,
    gradient: 'from-emerald-500 via-teal-500 to-cyan-600',
    bgLight: 'bg-emerald-50',
    border: 'border-emerald-200',
    text: 'text-emerald-700',
    badge: 'bg-emerald-100 text-emerald-800',
    shadow: 'shadow-emerald-500/25',
    labelShort: 'หุ่นยนต์',
    description: 'หุ่นยนต์ระดับพื้นฐาน หุ่นยนต์ผสม และหุ่นยนต์ระดับกลาง'
  },
  'ปฐมวัย': {
    icon: Star,
    gradient: 'from-amber-400 via-orange-400 to-pink-500',
    bgLight: 'bg-amber-50',
    border: 'border-amber-200',
    text: 'text-amber-700',
    badge: 'bg-amber-100 text-amber-800',
    shadow: 'shadow-amber-500/25',
    labelShort: 'ปฐมวัย',
    description: 'การปั้นดินน้ำมัน และสร้างภาพด้วยการฉีก ตัด ปะ กระดาษ ระดับปฐมวัย'
  },
  'เรียนรวม - ภาษาไทย': {
    icon: BookOpen,
    gradient: 'from-fuchsia-500 via-pink-500 to-rose-500',
    bgLight: 'bg-fuchsia-50',
    border: 'border-fuchsia-200',
    text: 'text-fuchsia-700',
    badge: 'bg-fuchsia-100 text-fuchsia-800',
    shadow: 'shadow-fuchsia-500/25',
    labelShort: 'เรียนรวม ภาษาไทย',
    description: 'การเล่านิทาน และนักอ่านข่าวรุ่นเยาว์ (นักเรียนเรียนรวม)'
  },
  'เรียนรวม - สังคมศึกษา ศาสนาและวัฒนธรรม': {
    icon: Landmark,
    gradient: 'from-pink-500 via-rose-500 to-amber-500',
    bgLight: 'bg-pink-50',
    border: 'border-pink-200',
    text: 'text-pink-700',
    badge: 'bg-pink-100 text-pink-800',
    shadow: 'shadow-pink-500/25',
    labelShort: 'เรียนรวม สังคมฯ',
    description: 'การประกวดมารยาทไทย (นักเรียนเรียนรวม)'
  },
  'เรียนรวม - ศิลปะ': {
    icon: Palette,
    gradient: 'from-rose-500 via-fuchsia-500 to-purple-500',
    bgLight: 'bg-rose-50',
    border: 'border-rose-200',
    text: 'text-rose-700',
    badge: 'bg-rose-100 text-rose-800',
    shadow: 'shadow-rose-500/25',
    labelShort: 'เรียนรวม ศิลปะ',
    description: 'วาดภาพระบายสี ปั้นดินน้ำมัน ฉีกตัดปะ และสร้างภาพด้วยสีเทียน (เรียนรวม)'
  },
  'เรียนรวม - วิทยาศาสตร์และเทคโนโลยี': {
    icon: Atom,
    gradient: 'from-purple-500 via-fuchsia-500 to-cyan-500',
    bgLight: 'bg-purple-50',
    border: 'border-purple-200',
    text: 'text-purple-700',
    badge: 'bg-purple-100 text-purple-800',
    shadow: 'shadow-purple-500/25',
    labelShort: 'เรียนรวม วิทย์ฯ',
    description: 'การจัดสวนถาดแบบชื้น และกิจกรรมวิทยาศาสตร์ (นักเรียนเรียนรวม)'
  },
  'เรียนรวม - ดนตรี': {
    icon: Music,
    gradient: 'from-indigo-500 via-purple-500 to-fuchsia-500',
    bgLight: 'bg-indigo-50',
    border: 'border-indigo-200',
    text: 'text-indigo-700',
    badge: 'bg-indigo-100 text-indigo-800',
    shadow: 'shadow-indigo-500/25',
    labelShort: 'เรียนรวม ดนตรี',
    description: 'การประกวดขับร้องเพลงไทยลูกทุ่ง (นักเรียนเรียนรวม)'
  },
  'เรียนรวม - นาฏศิลป์': {
    icon: Sparkles,
    gradient: 'from-pink-500 via-purple-500 to-violet-600',
    bgLight: 'bg-violet-50',
    border: 'border-violet-200',
    text: 'text-violet-700',
    badge: 'bg-violet-100 text-violet-800',
    shadow: 'shadow-violet-500/25',
    labelShort: 'เรียนรวม นาฏศิลป์',
    description: 'การแข่งขันนาฏศิลป์และศิลปะการแสดง (นักเรียนเรียนรวม)'
  },
  'นักบินน้อย': {
    icon: Compass,
    gradient: 'from-sky-500 via-blue-600 to-indigo-600',
    bgLight: 'bg-sky-50',
    border: 'border-sky-200',
    text: 'text-sky-700',
    badge: 'bg-sky-100 text-sky-800',
    shadow: 'shadow-sky-500/25',
    labelShort: 'นักบินน้อย',
    description: 'เครื่องร่อนแบบเดินตาม เครื่องร่อนนาน และเครื่องบินพลังยาง'
  },

  // ── Legacy aliases (backward compatibility) ──
  'ดนตรี-นาฏศิลป์': {
    icon: Music,
    gradient: 'from-purple-500 via-violet-500 to-indigo-600',
    bgLight: 'bg-purple-50',
    border: 'border-purple-200',
    text: 'text-purple-600',
    badge: 'bg-purple-100 text-purple-700',
    shadow: 'shadow-purple-500/25',
    labelShort: 'ดนตรี-นาฏศิลป์',
    description: 'ขับร้อง ดนตรีไทย ดนตรีสากล ขับร้องเพลงไทยลูกทุ่ง และรำไทย'
  },
  'คอมพิวเตอร์-เทคโนโลยี': {
    icon: Laptop,
    gradient: 'from-blue-500 via-cyan-500 to-teal-500',
    bgLight: 'bg-blue-50',
    border: 'border-blue-200',
    text: 'text-blue-600',
    badge: 'bg-blue-100 text-blue-700',
    shadow: 'shadow-blue-500/25',
    labelShort: 'คอมพิวเตอร์',
    description: 'การสร้างการ์ตูน แอนิเมชัน เว็บไซต์ การเขียนโปรแกรม และกราฟิก'
  },
  'หุ่นยนต์-STEM': {
    icon: Bot,
    gradient: 'from-emerald-500 via-teal-500 to-cyan-600',
    bgLight: 'bg-emerald-50',
    border: 'border-emerald-200',
    text: 'text-emerald-600',
    badge: 'bg-emerald-100 text-emerald-700',
    shadow: 'shadow-emerald-500/25',
    labelShort: 'หุ่นยนต์ & STEM',
    description: 'หุ่นยนต์อัตโนมัติ กึ่งอัตโนมัติ โครงงานสะเต็ม และนวัตกรรม'
  },
  'การศึกษาพิเศษ': {
    icon: Heart,
    gradient: 'from-fuchsia-500 via-pink-500 to-rose-500',
    bgLight: 'bg-fuchsia-50',
    border: 'border-fuchsia-200',
    text: 'text-fuchsia-600',
    badge: 'bg-fuchsia-100 text-fuchsia-700',
    shadow: 'shadow-fuchsia-500/25',
    labelShort: 'การศึกษาพิเศษ',
    description: 'รายการแข่งขันสำหรับนักเรียนเรียนรวมและศูนย์การศึกษาพิเศษ'
  }
};

/**
 * Get category styling meta by subject group name
 */
export function getCategoryMeta(groupName) {
  if (!groupName) {
    return {
      icon: Layers,
      gradient: 'from-blue-500 to-indigo-600',
      bgLight: 'bg-blue-50',
      border: 'border-blue-200',
      text: 'text-blue-600',
      badge: 'bg-blue-100 text-blue-700',
      shadow: 'shadow-blue-500/25',
      labelShort: 'ทั่วไป',
      description: 'หมวดหมู่รายการแข่งขันศิลปหัตถกรรมนักเรียน'
    };
  }

  // Exact match first so 'ภาษาต่างประเทศที่ ๒' does not match 'ภาษาต่างประเทศ'
  if (CATEGORY_META_MAP[groupName]) {
    return CATEGORY_META_MAP[groupName];
  }

  // Fallback partial match
  for (const [key, meta] of Object.entries(CATEGORY_META_MAP)) {
    if (groupName.includes(key) || key.includes(groupName)) {
      return meta;
    }
  }

  // Default fallback
  return {
    icon: Sparkles,
    gradient: 'from-blue-500 via-cyan-500 to-indigo-600',
    bgLight: 'bg-blue-50',
    border: 'border-blue-200',
    text: 'text-blue-600',
    badge: 'bg-blue-100 text-blue-700',
    shadow: 'shadow-blue-500/25',
    labelShort: groupName,
    description: `หมวดหมู่รายการแข่งขัน ${groupName}`
  };
}

/**
 * Get modern, colorful styling for system navigation topics
 */
export function getNavTopicMeta(path, label = '') {
  const cleanPath = path ? path.split('?')[0] : '';

  // Check query params or specific labels for School and Network management
  if (path?.includes('tab=schools') || cleanPath === '/schools' || label.includes('จัดการรายชื่อโรงเรียน') || label.includes('จัดการข้อมูลโรงเรียน')) {
    return {
      icon: School,
      gradient: 'from-blue-600 via-indigo-600 to-sky-600',
      textColor: 'text-blue-600',
      bgPill: 'bg-blue-50',
      shadow: 'shadow-blue-500/20'
    };
  }

  if (path?.includes('tab=networks') || cleanPath === '/networks' || label.includes('จัดการกลุ่มเครือข่าย')) {
    return {
      icon: Building2,
      gradient: 'from-emerald-500 via-teal-500 to-cyan-600',
      textColor: 'text-emerald-600',
      bgPill: 'bg-emerald-50',
      shadow: 'shadow-emerald-500/20'
    };
  }

  if (path?.includes('tab=transfer')) {
    return {
      icon: Send,
      gradient: 'from-blue-600 via-cyan-500 to-teal-500',
      textColor: 'text-blue-600',
      bgPill: 'bg-blue-50',
      shadow: 'shadow-blue-500/20'
    };
  }

  switch (cleanPath) {
    case '/':
      return {
        icon: Home,
        gradient: 'from-blue-500 to-indigo-600',
        textColor: 'text-blue-600',
        bgPill: 'bg-blue-50',
        shadow: 'shadow-blue-500/20'
      };
    case '/categories':
      return {
        icon: Layers,
        gradient: 'from-blue-500 to-sky-500',
        textColor: 'text-blue-600',
        bgPill: 'bg-blue-50',
        shadow: 'shadow-blue-500/20'
      };
    case '/competitions':
      return {
        icon: Trophy,
        gradient: 'from-amber-500 to-orange-500',
        textColor: 'text-amber-600',
        bgPill: 'bg-amber-50',
        shadow: 'shadow-amber-500/20'
      };
    case '/register':
    case '/register-admin':
      return {
        icon: UserPlus,
        gradient: 'from-emerald-500 to-teal-500',
        textColor: 'text-emerald-600',
        bgPill: 'bg-emerald-50',
        shadow: 'shadow-emerald-500/20'
      };
    case '/participants':
      return {
        icon: Users,
        gradient: 'from-cyan-500 to-blue-500',
        textColor: 'text-cyan-600',
        bgPill: 'bg-cyan-50',
        shadow: 'shadow-cyan-500/20'
      };
    case '/results':
      return {
        icon: Award,
        gradient: 'from-yellow-400 via-amber-500 to-orange-500',
        textColor: 'text-amber-600',
        bgPill: 'bg-amber-50',
        shadow: 'shadow-amber-500/20'
      };
    case '/download':
      return {
        icon: Download,
        gradient: 'from-rose-500 to-pink-600',
        textColor: 'text-rose-600',
        bgPill: 'bg-rose-50',
        shadow: 'shadow-rose-500/20'
      };
    case '/verify':
      return {
        icon: CheckCircle,
        gradient: 'from-teal-500 to-emerald-600',
        textColor: 'text-teal-600',
        bgPill: 'bg-teal-50',
        shadow: 'shadow-teal-500/20'
      };
    case '/network':
      return {
        icon: Building2,
        gradient: 'from-sky-500 to-blue-600',
        textColor: 'text-sky-600',
        bgPill: 'bg-sky-50',
        shadow: 'shadow-sky-500/20'
      };
    case '/district':
      return {
        icon: Building,
        gradient: 'from-sky-500 to-blue-600',
        textColor: 'text-sky-600',
        bgPill: 'bg-sky-50',
        shadow: 'shadow-sky-500/20'
      };
    case '/committees':
      return {
        icon: UserCheck,
        gradient: 'from-blue-600 to-cyan-500',
        textColor: 'text-blue-600',
        bgPill: 'bg-blue-50',
        shadow: 'shadow-blue-500/20'
      };
    case '/admin/designer':
      return {
        icon: Palette,
        gradient: 'from-fuchsia-500 via-rose-500 to-pink-500',
        textColor: 'text-fuchsia-600',
        bgPill: 'bg-fuchsia-50',
        shadow: 'shadow-fuchsia-500/20'
      };
    case '/admin/users':
      return {
        icon: UserCog,
        gradient: 'from-blue-600 to-cyan-600',
        textColor: 'text-blue-600',
        bgPill: 'bg-blue-50',
        shadow: 'shadow-blue-500/20'
      };
    case '/matchday-docs':
      return {
        icon: FileCheck,
        gradient: 'from-emerald-500 via-teal-500 to-blue-600',
        textColor: 'text-teal-600',
        bgPill: 'bg-teal-50',
        shadow: 'shadow-teal-500/20'
      };
    case '/admin':
      return {
        icon: Settings,
        gradient: 'from-slate-700 to-slate-900',
        textColor: 'text-slate-700',
        bgPill: 'bg-slate-100',
        shadow: 'shadow-slate-500/20'
      };
    default:
      return {
        icon: Sparkles,
        gradient: 'from-blue-500 to-indigo-600',
        textColor: 'text-blue-600',
        bgPill: 'bg-blue-50',
        shadow: 'shadow-blue-500/20'
      };
  }
}

/**
 * Modern colorful icon badge component for categories
 */
export function ModernCategoryIcon({ group, size = 'md', className = '' }) {
  const meta = getCategoryMeta(group);
  const Icon = meta.icon;

  const sizeMap = {
    sm: { container: 'w-8 h-8 rounded-xl', icon: 'w-4 h-4' },
    md: { container: 'w-11 h-11 rounded-2xl', icon: 'w-5.5 h-5.5' },
    lg: { container: 'w-14 h-14 rounded-2xl', icon: 'w-7 h-7' },
    xl: { container: 'w-16 h-16 rounded-3xl', icon: 'w-8 h-8' }
  };

  const sz = sizeMap[size] || sizeMap.md;

  return (
    <div
      className={`flex items-center justify-center shrink-0 bg-gradient-to-tr ${meta.gradient} text-white shadow-md ${meta.shadow} ${sz.container} ${className} transition-transform duration-200 group-hover:scale-105`}
    >
      <Icon className={sz.icon} />
    </div>
  );
}

/**
 * Modern colorful icon component for system navigation topics
 */
export function ModernTopicIcon({ path, label, active = false, size = 'sm' }) {
  const meta = getNavTopicMeta(path, label);
  const Icon = meta.icon;

  if (active) {
    return (
      <div
        className={`w-6 h-6 rounded-lg bg-gradient-to-tr ${meta.gradient} text-white flex items-center justify-center shrink-0 shadow-xs shadow-blue-500/30`}
      >
        <Icon className="w-3.5 h-3.5" />
      </div>
    );
  }

  return (
    <div
      className={`w-6 h-6 rounded-lg ${meta.bgPill} ${meta.textColor} flex items-center justify-center shrink-0 transition-transform duration-150`}
    >
      <Icon className="w-3.5 h-3.5" />
    </div>
  );
}

/**
 * Soft pastel card palettes + circular gradient icon + gentle bottom wave
 * matching the signature devhub-me.web.app card style.
 */
export const PASTEL_PALETTES = {
  blue: {
    circleGrad: 'from-sky-400 to-blue-600',
    iconShadow: 'shadow-blue-500/25',
    border: 'border-blue-100/80 hover:border-blue-300',
    activeBorder: 'border-blue-500 ring-2 ring-blue-200/80',
    activeBg: 'bg-blue-50/45',
    cardShadow: 'shadow-[0_12px_30px_-14px_rgba(37,99,235,0.18)]',
    waveColor: '#DBEAFE',
    activeWaveColor: '#BFDBFE',
    pill: 'bg-blue-50 text-blue-700 border-blue-100',
    activePill: 'bg-blue-600 text-white border-blue-600',
    titleHover: 'group-hover:text-blue-600',
  },
  purple: {
    circleGrad: 'from-fuchsia-400 to-purple-600',
    iconShadow: 'shadow-purple-500/25',
    border: 'border-purple-100/80 hover:border-purple-300',
    activeBorder: 'border-purple-500 ring-2 ring-purple-200/80',
    activeBg: 'bg-purple-50/45',
    cardShadow: 'shadow-[0_12px_30px_-14px_rgba(147,51,234,0.18)]',
    waveColor: '#F3E8FF',
    activeWaveColor: '#E9D5FF',
    pill: 'bg-purple-50 text-purple-700 border-purple-100',
    activePill: 'bg-purple-600 text-white border-purple-600',
    titleHover: 'group-hover:text-purple-600',
  },
  emerald: {
    circleGrad: 'from-emerald-400 to-green-600',
    iconShadow: 'shadow-emerald-500/25',
    border: 'border-emerald-100/80 hover:border-emerald-300',
    activeBorder: 'border-emerald-500 ring-2 ring-emerald-200/80',
    activeBg: 'bg-emerald-50/45',
    cardShadow: 'shadow-[0_12px_30px_-14px_rgba(16,185,129,0.18)]',
    waveColor: '#D1FAE5',
    activeWaveColor: '#A7F3D0',
    pill: 'bg-emerald-50 text-emerald-700 border-emerald-100',
    activePill: 'bg-emerald-600 text-white border-emerald-600',
    titleHover: 'group-hover:text-emerald-600',
  },
  orange: {
    circleGrad: 'from-amber-400 to-orange-500',
    iconShadow: 'shadow-orange-500/25',
    border: 'border-amber-100/80 hover:border-amber-300',
    activeBorder: 'border-orange-500 ring-2 ring-amber-200/80',
    activeBg: 'bg-amber-50/45',
    cardShadow: 'shadow-[0_12px_30px_-14px_rgba(249,115,22,0.18)]',
    waveColor: '#FFEDD5',
    activeWaveColor: '#FED7AA',
    pill: 'bg-amber-50 text-amber-700 border-amber-100',
    activePill: 'bg-orange-500 text-white border-orange-500',
    titleHover: 'group-hover:text-orange-600',
  },
  rose: {
    circleGrad: 'from-rose-400 to-pink-600',
    iconShadow: 'shadow-rose-500/25',
    border: 'border-rose-100/80 hover:border-rose-300',
    activeBorder: 'border-rose-500 ring-2 ring-rose-200/80',
    activeBg: 'bg-rose-50/45',
    cardShadow: 'shadow-[0_12px_30px_-14px_rgba(244,63,94,0.18)]',
    waveColor: '#FFE4E6',
    activeWaveColor: '#FECDD3',
    pill: 'bg-rose-50 text-rose-700 border-rose-100',
    activePill: 'bg-rose-600 text-white border-rose-600',
    titleHover: 'group-hover:text-rose-600',
  },
  cyan: {
    circleGrad: 'from-cyan-400 to-sky-600',
    iconShadow: 'shadow-cyan-500/25',
    border: 'border-cyan-100/80 hover:border-cyan-300',
    activeBorder: 'border-cyan-500 ring-2 ring-cyan-200/80',
    activeBg: 'bg-cyan-50/45',
    cardShadow: 'shadow-[0_12px_30px_-14px_rgba(6,182,212,0.18)]',
    waveColor: '#CFFAFE',
    activeWaveColor: '#A5F3FC',
    pill: 'bg-cyan-50 text-cyan-700 border-cyan-100',
    activePill: 'bg-cyan-600 text-white border-cyan-600',
    titleHover: 'group-hover:text-cyan-600',
  },
  indigo: {
    circleGrad: 'from-indigo-400 to-blue-600',
    iconShadow: 'shadow-indigo-500/25',
    border: 'border-indigo-100/80 hover:border-indigo-300',
    activeBorder: 'border-indigo-500 ring-2 ring-indigo-200/80',
    activeBg: 'bg-indigo-50/45',
    cardShadow: 'shadow-[0_12px_30px_-14px_rgba(99,102,241,0.18)]',
    waveColor: '#E0E7FF',
    activeWaveColor: '#C7D2FE',
    pill: 'bg-indigo-50 text-indigo-700 border-indigo-100',
    activePill: 'bg-indigo-600 text-white border-indigo-600',
    titleHover: 'group-hover:text-indigo-600',
  },
  amber: {
    circleGrad: 'from-yellow-400 to-amber-500',
    iconShadow: 'shadow-amber-500/25',
    border: 'border-amber-100/80 hover:border-amber-300',
    activeBorder: 'border-amber-500 ring-2 ring-amber-200/80',
    activeBg: 'bg-amber-50/45',
    cardShadow: 'shadow-[0_12px_30px_-14px_rgba(245,158,11,0.18)]',
    waveColor: '#FEF3C7',
    activeWaveColor: '#FDE68A',
    pill: 'bg-amber-50 text-amber-800 border-amber-100',
    activePill: 'bg-amber-500 text-white border-amber-500',
    titleHover: 'group-hover:text-amber-600',
  },
  teal: {
    circleGrad: 'from-teal-400 to-emerald-600',
    iconShadow: 'shadow-teal-500/25',
    border: 'border-teal-100/80 hover:border-teal-300',
    activeBorder: 'border-teal-500 ring-2 ring-teal-200/80',
    activeBg: 'bg-teal-50/45',
    cardShadow: 'shadow-[0_12px_30px_-14px_rgba(20,184,166,0.18)]',
    waveColor: '#CCFBF1',
    activeWaveColor: '#99F6E4',
    pill: 'bg-teal-50 text-teal-700 border-teal-100',
    activePill: 'bg-teal-600 text-white border-teal-600',
    titleHover: 'group-hover:text-teal-600',
  },
  violet: {
    circleGrad: 'from-violet-400 to-purple-600',
    iconShadow: 'shadow-violet-500/25',
    border: 'border-violet-100/80 hover:border-violet-300',
    activeBorder: 'border-violet-500 ring-2 ring-violet-200/80',
    activeBg: 'bg-violet-50/45',
    cardShadow: 'shadow-[0_12px_30px_-14px_rgba(139,92,246,0.18)]',
    waveColor: '#EDE9FE',
    activeWaveColor: '#DDD6FE',
    pill: 'bg-violet-50 text-violet-700 border-violet-100',
    activePill: 'bg-violet-600 text-white border-violet-600',
    titleHover: 'group-hover:text-violet-600',
  },
  fuchsia: {
    circleGrad: 'from-fuchsia-400 to-pink-600',
    iconShadow: 'shadow-fuchsia-500/25',
    border: 'border-fuchsia-100/80 hover:border-fuchsia-300',
    activeBorder: 'border-fuchsia-500 ring-2 ring-fuchsia-200/80',
    activeBg: 'bg-fuchsia-50/45',
    cardShadow: 'shadow-[0_12px_30px_-14px_rgba(217,70,239,0.18)]',
    waveColor: '#FAE8FF',
    activeWaveColor: '#F5D0FE',
    pill: 'bg-fuchsia-50 text-fuchsia-700 border-fuchsia-100',
    activePill: 'bg-fuchsia-600 text-white border-fuchsia-600',
    titleHover: 'group-hover:text-fuchsia-600',
  },
};

export function getCategoryCardStyle(group) {
  if (!group || group === 'ALL') return PASTEL_PALETTES.blue;
  const meta = getCategoryMeta(group);
  const bg = meta.bgLight || '';
  if (bg.includes('red') || bg.includes('rose') || bg.includes('pink')) return PASTEL_PALETTES.rose;
  if (bg.includes('indigo')) return PASTEL_PALETTES.indigo;
  if (bg.includes('cyan')) return PASTEL_PALETTES.cyan;
  if (bg.includes('yellow')) return PASTEL_PALETTES.amber;
  if (bg.includes('amber')) return PASTEL_PALETTES.orange;
  if (bg.includes('lime') || bg.includes('green') || bg.includes('emerald')) return PASTEL_PALETTES.emerald;
  if (bg.includes('purple')) return PASTEL_PALETTES.purple;
  if (bg.includes('violet')) return PASTEL_PALETTES.violet;
  if (bg.includes('fuchsia')) return PASTEL_PALETTES.fuchsia;
  if (bg.includes('teal')) return PASTEL_PALETTES.teal;
  return PASTEL_PALETTES.blue;
}

const WAVE_PATHS = [
  'M0,25 C90,55 210,5 320,38 L320,60 L0,60 Z',
  'M0,32 C100,10 220,52 320,24 L320,60 L0,60 Z',
  'M0,26 C110,55 210,12 320,35 L320,60 L0,60 Z',
  'M0,34 C95,12 215,50 320,26 L320,60 L0,60 Z',
];

export function PastelCardWave({
  color = '#DBEAFE',
  opacity = 0.85,
  heightClass = 'h-8',
  variant = 0,
}) {
  const pathD = WAVE_PATHS[variant % WAVE_PATHS.length];
  return (
    <svg
      viewBox="0 0 320 60"
      preserveAspectRatio="none"
      className={`pointer-events-none absolute bottom-0 left-0 w-full ${heightClass}`}
      aria-hidden="true"
    >
      <path d={pathD} fill={color} fillOpacity={opacity} />
    </svg>
  );
}
