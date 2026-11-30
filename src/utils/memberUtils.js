/**
 * Shared utilities for managing multi-member student/teacher rosters,
 * client-side portrait photo compression for ID cards, and legacy flat-field compatibility.
 */

export const createEmptyStudent = (defaultLevel = '') => ({
  name: '',
  level: defaultLevel,
  photo: '',
});

export const createEmptyTeacher = () => ({
  name: '',
  phone: '',
  photo: '',
});

/**
 * Determine initial visible slot count so small/medium teams (<= softCap)
 * display every required slot immediately while huge teams (e.g. 40 students)
 * start cleanly with expand controls.
 */
export const getInitialSlotCount = (maxCount, softCap = 6) => {
  const num = Number(maxCount) || 1;
  return Math.max(1, Math.min(num, softCap));
};

/**
 * Resize a member array to targetCount while preserving existing inputs & photos.
 */
export const resizeMemberSlots = (currentList = [], targetCount = 1, factoryFn) => {
  const safeTarget = Math.max(1, Number(targetCount) || 1);
  const existing = Array.isArray(currentList) ? [...currentList] : [];
  if (existing.length > safeTarget) {
    // Keep filled items first if user filled later rows, otherwise trim from end
    const filled = existing.filter((item) => (item?.name || '').trim() || item?.photo);
    if (filled.length >= safeTarget) {
      return filled.slice(0, safeTarget);
    }
    const result = [...filled];
    while (result.length < safeTarget) {
      result.push(factoryFn());
    }
    return result;
  }
  const result = [...existing];
  while (result.length < safeTarget) {
    result.push(factoryFn());
  }
  return result;
};

/**
 * Center-crop and compress an uploaded portrait image into a lightweight
 * ~3:4 JPEG Data URL (~8–15 KB) suitable for ID card printing and Firestore storage.
 */
export const compressIdPhoto = (file, options = {}) => {
  const { maxWidth = 220, maxHeight = 280, quality = 0.72 } = options;

  return new Promise((resolve, reject) => {
    if (!file || !file.type?.startsWith('image/')) {
      reject(new Error('กรุณาเลือกไฟล์รูปภาพ (JPG, PNG, WEBP)'));
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = maxWidth;
        canvas.height = maxHeight;
        const ctx = canvas.getContext('2d');

        // Fill white background (handles transparent PNG)
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, maxWidth, maxHeight);

        const targetRatio = maxWidth / maxHeight;
        const srcRatio = img.width / img.height;

        let sx = 0;
        let sy = 0;
        let sw = img.width;
        let sh = img.height;

        if (srcRatio > targetRatio) {
          // Wider than portrait target: crop horizontally centered
          sw = img.height * targetRatio;
          sx = (img.width - sw) / 2;
        } else if (srcRatio < targetRatio) {
          // Taller than portrait target: crop slightly toward upper third (keeps face centered)
          sh = img.width / targetRatio;
          sy = Math.max(0, (img.height - sh) * 0.25);
        }

        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, maxWidth, maxHeight);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        URL.revokeObjectURL(objectUrl);
        resolve(dataUrl);
      } catch (err) {
        URL.revokeObjectURL(objectUrl);
        reject(new Error('ไม่สามารถประมวลผลรูปภาพได้'));
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('ไฟล์รูปภาพไม่ถูกต้องหรือไม่รองรับ'));
    };

    img.src = objectUrl;
  });
};

/**
 * Normalize students & teachers arrays from either modern structured entries
 * or legacy flat comma-separated fields.
 */
export const normalizeEntryMembers = (entry, ensureNonEmpty = false) => {
  let students = [];
  if (Array.isArray(entry?.students) && entry.students.length > 0) {
    students = entry.students
      .map((s) => ({
        name: (s?.name || '').trim(),
        level: (s?.level || '').trim(),
        photo: s?.photo || '',
      }))
      .filter((s) => s.name || s.photo);
  } else if (entry?.studentName) {
    students = String(entry.studentName)
      .split(',')
      .map((name) => name.trim())
      .filter(Boolean)
      .map((name) => ({
        name,
        level: (entry?.studentLevel || '').trim(),
        photo: '',
      }));
  }

  let teachers = [];
  if (Array.isArray(entry?.teachers) && entry.teachers.length > 0) {
    teachers = entry.teachers
      .map((t) => ({
        name: (t?.name || '').trim(),
        phone: (t?.phone || '').trim(),
        photo: t?.photo || '',
      }))
      .filter((t) => t.name || t.photo);
  } else if (entry?.teacherName) {
    teachers = String(entry.teacherName)
      .split(',')
      .map((name) => name.trim())
      .filter(Boolean)
      .map((name) => ({
        name,
        phone: (entry?.teacherPhone || entry?.phone || '').trim(),
        photo: '',
      }));
  }

  if (ensureNonEmpty) {
    if (students.length === 0) students = [createEmptyStudent(entry?.studentLevel || '')];
    if (teachers.length === 0) teachers = [createEmptyTeacher()];
  }

  return { students, teachers };
};

/**
 * Flatten structured students & teachers arrays into legacy comma-separated strings
 * alongside clean structured arrays for full backward compatibility.
 */
export const flattenMembersForLegacyFields = (students = [], teachers = []) => {
  const cleanStudents = (Array.isArray(students) ? students : [])
    .filter((s) => (s?.name || '').trim() !== '')
    .map((s) => ({
      name: s.name.trim(),
      level: (s.level || '').trim(),
      photo: s.photo || '',
    }));

  const cleanTeachers = (Array.isArray(teachers) ? teachers : [])
    .filter((t) => (t?.name || '').trim() !== '')
    .map((t) => ({
      name: t.name.trim(),
      phone: (t.phone || '').trim(),
      photo: t.photo || '',
    }));

  const studentName = cleanStudents.map((s) => s.name).join(', ');
  const studentLevel = [...new Set(cleanStudents.map((s) => s.level).filter(Boolean))].join(', ');
  const teacherName = cleanTeachers.map((t) => t.name).join(', ');
  const teacherPhone = [...new Set(cleanTeachers.map((t) => t.phone).filter(Boolean))].join(', ');

  return {
    students: cleanStudents,
    teachers: cleanTeachers,
    studentName,
    studentLevel,
    teacherName,
    teacherPhone,
    phone: teacherPhone,
  };
};

/**
 * Estimate payload size in KB to stay safely under Firestore's 1 MiB document limit.
 */
export const estimatePayloadKB = (students = [], teachers = []) => {
  try {
    return Math.ceil(JSON.stringify({ students, teachers }).length / 1024);
  } catch {
    return 0;
  }
};
