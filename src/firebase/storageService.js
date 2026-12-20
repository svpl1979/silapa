import { isMockFirebase } from './config';
import { compressIdPhoto } from '../utils/memberUtils';
import { compressCertImage } from '../utils/certificateThemes';

const SETTINGS_CACHE_KEY = 'silapa_settings';
const driveDataUrlCache = new Map();

let runtimeDriveConfig = null;

const sanitizeSegment = (val = '') =>
  String(val || 'general')
    .trim()
    .replace(/[^a-zA-Z0-9ก-๙_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 64) || 'general';

const readCachedDriveConfig = () => {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(SETTINGS_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const ds = parsed && typeof parsed === 'object' ? parsed.driveStorage : null;
    if (!ds || typeof ds !== 'object') return null;
    // Never load uploadToken from public localStorage cache; it lives in memory via settings/drive_secrets
    return {
      enabled: ds.enabled,
      webAppUrl: ds.webAppUrl,
      folderId: ds.folderId,
      folderName: ds.folderName,
      updatedAt: ds.updatedAt,
    };
  } catch {
    return null;
  }
};

const readEnvDriveConfig = () => {
  try {
    return {
      webAppUrl: String(import.meta.env.VITE_GOOGLE_DRIVE_WEBAPP_URL || '').trim(),
      folderId: extractDriveFolderId(import.meta.env.VITE_GOOGLE_DRIVE_FOLDER_ID || ''),
      uploadToken: String(import.meta.env.VITE_GOOGLE_DRIVE_SECRET || '').trim(),
      enabled:
        import.meta.env.VITE_ENABLE_GOOGLE_DRIVE_STORAGE === 'true' ||
        Boolean(import.meta.env.VITE_GOOGLE_DRIVE_WEBAPP_URL),
    };
  } catch {
    return { webAppUrl: '', folderId: '', uploadToken: '', enabled: false };
  }
};

export const extractDriveFolderId = (input = '') => {
  const raw = String(input || '').trim();
  if (!raw) return '';
  const folderMatch = raw.match(/\/folders\/([a-zA-Z0-9_-]{10,})/);
  if (folderMatch) return folderMatch[1];
  const idParamMatch = raw.match(/[?&]id=([a-zA-Z0-9_-]{10,})/);
  if (idParamMatch) return idParamMatch[1];
  if (/^[a-zA-Z0-9_-]{10,}$/.test(raw)) return raw;
  return '';
};

export const extractGoogleDriveFileId = (input = '') => {
  const raw = String(input || '').trim();
  if (!raw || raw.startsWith('data:')) return '';
  if (raw.startsWith('gdrive:')) {
    const id = raw.slice('gdrive:'.length).trim();
    return /^[a-zA-Z0-9_-]{10,}$/.test(id) ? id : '';
  }
  const lh3Match = raw.match(/lh3\.googleusercontent\.com\/d\/([a-zA-Z0-9_-]{10,})/);
  if (lh3Match) return lh3Match[1];
  const fileMatch = raw.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]{10,})/);
  if (fileMatch) return fileMatch[1];
  const thumbOrUcMatch = raw.match(/drive\.google\.com\/(?:thumbnail|uc|open)\b.*[?&]id=([a-zA-Z0-9_-]{10,})/);
  if (thumbOrUcMatch) return thumbOrUcMatch[1];
  return '';
};

export const buildDriveImageUrl = (fileId, width = 1200) => {
  const cleanId = extractGoogleDriveFileId(`gdrive:${fileId}`) || String(fileId || '').trim();
  if (!cleanId) return '';
  const safeWidth = Math.max(64, Math.min(2400, Number(width) || 1200));
  return `https://lh3.googleusercontent.com/d/${cleanId}=w${safeWidth}`;
};

export const normalizeDriveImageUrl = (url = '', width = 1200) => {
  const raw = String(url || '').trim();
  if (!raw || raw.startsWith('data:')) return raw;
  const fileId = extractGoogleDriveFileId(raw);
  if (!fileId) return raw;
  return buildDriveImageUrl(fileId, width);
};

export const isGoogleDriveImageUrl = (url = '') => {
  const raw = String(url || '').trim();
  if (!raw || raw.startsWith('data:')) return false;
  return Boolean(extractGoogleDriveFileId(raw));
};

export const isValidAppsScriptUrl = (url = '') => {
  const raw = String(url || '').trim();
  if (!raw) return false;
  return (
    /^https:\/\/script\.google\.com\/macros\/s\/[^/]+\/exec(?:\?.*)?$/i.test(raw) ||
    /^https:\/\/script\.googleusercontent\.com\/macros\/echo/i.test(raw)
  );
};

export const setDriveStorageConfig = (cfg) => {
  if (!cfg || typeof cfg !== 'object') {
    runtimeDriveConfig = null;
    return;
  }
  runtimeDriveConfig = {
    enabled: Boolean(cfg.enabled),
    webAppUrl: String(cfg.webAppUrl || '').trim(),
    folderId: extractDriveFolderId(cfg.folderId || ''),
    uploadToken: String(cfg.uploadToken || cfg.secret || '').trim(),
    folderName: String(cfg.folderName || '').trim(),
    updatedAt: cfg.updatedAt || '',
  };
};

export const getDriveStorageConfig = () => {
  const envCfg = readEnvDriveConfig();
  const cachedCfg = readCachedDriveConfig();
  const source = runtimeDriveConfig || cachedCfg || {};

  const webAppUrl = String(source.webAppUrl ?? envCfg.webAppUrl ?? '').trim();
  const folderId = extractDriveFolderId(source.folderId ?? envCfg.folderId ?? '');
  const uploadToken = String(source.uploadToken ?? source.secret ?? envCfg.uploadToken ?? '').trim();
  const enabled =
    typeof source.enabled === 'boolean' ? source.enabled : Boolean(envCfg.enabled && webAppUrl);

  return {
    enabled,
    webAppUrl,
    folderId,
    uploadToken,
    folderName: String(source.folderName || '').trim(),
    updatedAt: source.updatedAt || '',
  };
};

/**
 * Returns true when Google Drive Apps Script image storage is enabled and configured.
 * Falls back cleanly to compressed inline Data URLs whenever disabled or unreachable.
 */
export const isStorageUploadEnabled = () => {
  const cfg = getDriveStorageConfig();
  return Boolean(!isMockFirebase && cfg.enabled && isValidAppsScriptUrl(cfg.webAppUrl));
};

/**
 * Builds a ready-to-paste Google Apps Script (Code.gs) bridging Silapa uploads to Google Drive.
 */
export const buildAppsScriptCode = ({ folderId = '', uploadToken = '' } = {}) => {
  const cleanFolderId = extractDriveFolderId(folderId || '');
  const cleanSecret = String(uploadToken || '').trim();

  return `/**
 * Silapa Google Drive Image Storage Bridge (Code.gs)
 * ฟรี 100% — ไม่ต้องเปิด Firebase Blaze และไม่ต้องผูกบัตรเครดิต
 *
 * วิธีติดตั้ง:
 * 1. เปิด https://script.google.com แล้วกด "โครงการใหม่" (New project)
 * 2. ลบโค้ดเดิมออกทั้งหมด แล้ววางโค้ดนี้ลงไปแทน
 * 3. กด "ทำให้ใช้งานได้" (Deploy) > "การทำให้ใช้งานได้รายการใหม่" (New deployment)
 * 4. เลือกประเภท "เว็บแอป" (Web app)
 *    - ดำเนินการในฐานะ (Execute as): ฉัน (Me)
 *    - ผู้ที่มีสิทธิ์เข้าถึง (Who has access): ทุกคน (Anyone)
 * 5. คัดลอก URL ที่ลงท้ายด้วย /exec ไปวางในหน้า แอดมินสูงสุด > ตั้งค่าทั่วไป > Google Drive Storage
 */

var CONFIG = {
  DEFAULT_FOLDER_ID: ${JSON.stringify(cleanFolderId)},
  UPLOAD_SECRET: ${JSON.stringify(cleanSecret)},
  MAX_BYTES: 3 * 1024 * 1024, // 3 MB per image
  ALLOWED_MIMES: ['image/jpeg', 'image/png', 'image/webp'],
};

function doGet(e) {
  return jsonResponse({
    ok: true,
    service: 'Silapa Google Drive Image Bridge',
    hasDefaultFolder: Boolean(CONFIG.DEFAULT_FOLDER_ID),
  });
}

function doPost(e) {
  try {
    var raw = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
    var payload = JSON.parse(raw);
    var action = String(payload.action || 'upload').trim();

    if (CONFIG.UPLOAD_SECRET && action !== 'get_data_url') {
      var provided = String(payload.secret || '');
      if (provided !== CONFIG.UPLOAD_SECRET) {
        return jsonResponse({ ok: false, error: 'รหัสความปลอดภัยอัปโหลด (Secret Token) ไม่ถูกต้อง' });
      }
    }

    var rootFolderId = String(payload.folderId || CONFIG.DEFAULT_FOLDER_ID || '').trim();
    if (!rootFolderId) {
      return jsonResponse({ ok: false, error: 'ยังไม่ได้ระบุ Google Drive Folder ID' });
    }

    if (action === 'ping') {
      var root = DriveApp.getFolderById(rootFolderId);
      return jsonResponse({
        ok: true,
        folderId: root.getId(),
        folderName: root.getName(),
      });
    }

    if (action === 'upload') {
      var mimeType = String(payload.mimeType || 'image/jpeg').trim().toLowerCase();
      if (CONFIG.ALLOWED_MIMES.indexOf(mimeType) === -1) {
        return jsonResponse({ ok: false, error: 'รองรับเฉพาะไฟล์ภาพ JPG, PNG หรือ WebP เท่านั้น' });
      }

      var base64Data = String(payload.dataBase64 || '').trim();
      if (!base64Data) {
        return jsonResponse({ ok: false, error: 'ไม่พบข้อมูลรูปภาพสำหรับอัปโหลด' });
      }

      var bytes = Utilities.base64Decode(base64Data);
      if (bytes.length > CONFIG.MAX_BYTES) {
        return jsonResponse({ ok: false, error: 'ขนาดไฟล์ภาพเกิน 3 MB กรุณาย่อขนาดภาพก่อนอัปโหลด' });
      }

      var fileName = String(payload.fileName || ('silapa_' + Date.now() + '.jpg'))
        .replace(/[^a-zA-Z0-9ก-๙._-]+/g, '_')
        .slice(0, 120);
      var subPath = String(payload.subPath || '').trim();
      var targetFolder = getOrCreateNestedFolder(rootFolderId, subPath);
      var blob = Utilities.newBlob(bytes, mimeType, fileName);
      var file = targetFolder.createFile(blob);

      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

      var fileId = file.getId();
      var maxWidth = Math.max(64, Math.min(2400, Number(payload.maxWidth) || 1200));
      var directUrl = 'https://lh3.googleusercontent.com/d/' + fileId + '=w' + maxWidth;

      return jsonResponse({
        ok: true,
        fileId: fileId,
        url: directUrl,
        thumbnailUrl: 'https://drive.google.com/thumbnail?id=' + fileId + '&sz=w' + maxWidth,
        viewUrl: file.getUrl(),
        folderPath: subPath,
      });
    }

    if (action === 'get_data_url') {
      var targetId = String(payload.fileId || '').trim();
      if (!targetId) {
        return jsonResponse({ ok: false, error: 'ไม่พบ fileId' });
      }
      var imgFile = DriveApp.getFileById(targetId);
      if (!isFileInsideRootFolder(imgFile, rootFolderId)) {
        return jsonResponse({ ok: false, error: 'ไม่อนุญาตให้เข้าถึงไฟล์นอกโฟลเดอร์ที่กำหนด' });
      }
      var imgBlob = imgFile.getBlob();
      var imgMime = imgBlob.getContentType() || 'image/jpeg';
      var encoded = Utilities.base64Encode(imgBlob.getBytes());
      return jsonResponse({
        ok: true,
        fileId: targetId,
        dataUrl: 'data:' + imgMime + ';base64,' + encoded,
      });
    }

    if (action === 'delete') {
      var delId = String(payload.fileId || '').trim();
      if (!delId) {
        return jsonResponse({ ok: false, error: 'ไม่พบ fileId สำหรับลบไฟล์' });
      }
      var delFile = DriveApp.getFileById(delId);
      if (!isFileInsideRootFolder(delFile, rootFolderId)) {
        return jsonResponse({ ok: false, error: 'ไม่อนุญาตให้ลบไฟล์นอกโฟลเดอร์ที่กำหนด' });
      }
      delFile.setTrashed(true);
      return jsonResponse({ ok: true, fileId: delId });
    }

    return jsonResponse({ ok: false, error: 'ไม่รู้จักคำสั่ง action: ' + action });
  } catch (err) {
    return jsonResponse({
      ok: false,
      error: err && err.message ? String(err.message) : String(err),
    });
  }
}

function getOrCreateNestedFolder(rootFolderId, subPath) {
  var current = DriveApp.getFolderById(rootFolderId);
  if (!subPath) return current;
  var segments = String(subPath)
    .split('/')
    .map(function (s) {
      return String(s || '').trim().replace(/[^a-zA-Z0-9ก-๙_-]+/g, '_').slice(0, 64);
    })
    .filter(Boolean);

  for (var i = 0; i < segments.length; i++) {
    var name = segments[i];
    var iter = current.getFoldersByName(name);
    current = iter.hasNext() ? iter.next() : current.createFolder(name);
  }
  return current;
}

function isFileInsideRootFolder(file, rootFolderId) {
  var visited = {};
  var queue = [];
  var parents = file.getParents();
  while (parents.hasNext()) {
    queue.push({ folder: parents.next(), depth: 1 });
  }
  while (queue.length > 0) {
    var item = queue.shift();
    var fid = item.folder.getId();
    if (fid === rootFolderId) return true;
    if (visited[fid] || item.depth >= 6) continue;
    visited[fid] = true;
    var nextParents = item.folder.getParents();
    while (nextParents.hasNext()) {
      queue.push({ folder: nextParents.next(), depth: item.depth + 1 });
    }
  }
  return false;
}

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
`;
};

const parseDataUrl = (dataUrl = '') => {
  const str = String(dataUrl || '');
  const commaIdx = str.indexOf(',');
  if (commaIdx === -1) return { mimeType: 'image/jpeg', base64: '' };
  const header = str.slice(0, commaIdx);
  const mimeMatch = header.match(/:(.*?);/);
  return {
    mimeType: mimeMatch ? mimeMatch[1] : 'image/jpeg',
    base64: str.slice(commaIdx + 1),
  };
};

const postToAppsScript = async (payload, cfgOverride = null) => {
  const baseCfg = getDriveStorageConfig();
  const webAppUrl = String(cfgOverride?.webAppUrl ?? baseCfg.webAppUrl ?? '').trim();
  const folderId = extractDriveFolderId(cfgOverride?.folderId ?? baseCfg.folderId ?? '');
  const secret = String(
    cfgOverride?.uploadToken ?? cfgOverride?.secret ?? baseCfg.uploadToken ?? ''
  ).trim();

  if (!isValidAppsScriptUrl(webAppUrl)) {
    throw new Error('URL ของ Google Apps Script Web App ไม่ถูกต้อง (ต้องลงท้ายด้วย /exec)');
  }

  const res = await fetch(webAppUrl, {
    method: 'POST',
    // text/plain avoids CORS preflight (OPTIONS) failures on Google Apps Script Web Apps
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({
      ...payload,
      ...(folderId ? { folderId } : {}),
      ...(secret ? { secret } : {}),
    }),
    redirect: 'follow',
  });

  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error(
      res.ok
        ? 'Google Apps Script ตอบกลับไม่ใช่รูปแบบ JSON (กรุณาตรวจสอบสิทธิ์ Web App เป็น "ทุกคน / Anyone")'
        : `Google Apps Script ตอบกลับผิดพลาด (HTTP ${res.status})`
    );
  }

  if (!res.ok || !json?.ok) {
    throw new Error(json?.error || `ไม่สามารถเชื่อมต่อ Google Drive ได้ (HTTP ${res.status})`);
  }
  return json;
};

const uploadDataUrlToGoogleDrive = async (
  dataUrl,
  { subPath = '', fileName = '', maxWidth = 1200 } = {}
) => {
  const { mimeType, base64 } = parseDataUrl(dataUrl);
  if (!base64) throw new Error('ไม่สามารถแปลงไฟล์รูปภาพได้');
  const res = await postToAppsScript({
    action: 'upload',
    mimeType,
    dataBase64: base64,
    fileName,
    subPath,
    maxWidth,
  });
  const fileId = res.fileId || extractGoogleDriveFileId(res.url || '');
  const url = fileId ? buildDriveImageUrl(fileId, maxWidth) : res.url;
  return {
    url,
    storagePath: fileId ? `gdrive:${fileId}` : '',
    fileId: fileId || '',
    mode: 'google_drive',
  };
};

export const testGoogleDriveConnection = async (cfgOverride = null) => {
  try {
    const res = await postToAppsScript({ action: 'ping' }, cfgOverride);
    return {
      ok: true,
      folderId: res.folderId || '',
      folderName: res.folderName || '',
      error: '',
    };
  } catch (err) {
    return {
      ok: false,
      folderId: '',
      folderName: '',
      error: err?.message || 'ไม่สามารถเชื่อมต่อ Google Drive ได้',
    };
  }
};

/**
 * Compresses an ID photo (220x280 JPEG) and uploads to Google Drive if configured.
 * Falls back cleanly to compressed Data URL when Google Drive is not enabled yet.
 */
export const uploadMemberPhoto = async (
  file,
  { stage = 'network', network = '', schoolId = '', memberType = 'student' } = {}
) => {
  const dataUrl = await compressIdPhoto(file);
  if (!isStorageUploadEnabled()) {
    return { url: dataUrl, storagePath: '', fileId: '', mode: 'inline_fallback' };
  }

  try {
    const scopeDir = sanitizeSegment(schoolId || network || 'shared');
    const fileName = `${sanitizeSegment(memberType)}_${Date.now()}_${Math.random()
      .toString(36)
      .slice(2, 7)}.jpg`;
    const subPath = `photos/${sanitizeSegment(stage)}/${scopeDir}`;
    return await uploadDataUrlToGoogleDrive(dataUrl, { subPath, fileName, maxWidth: 800 });
  } catch (err) {
    console.warn('Google Drive upload fallback to compressed inline JPEG:', err?.message);
    return { url: dataUrl, storagePath: '', fileId: '', mode: 'inline_fallback' };
  }
};

/**
 * Compresses certificate graphic (background/logo/signature) and uploads to Google Drive if configured.
 * Falls back cleanly to compressed Data URL when Google Drive is not enabled yet.
 */
export const uploadCertificateAsset = async (
  file,
  options = {},
  { scope = 'district', network = '', assetType = 'asset' } = {}
) => {
  const dataUrl = await compressCertImage(file, options);
  if (!isStorageUploadEnabled()) {
    return { url: dataUrl, storagePath: '', fileId: '', mode: 'inline_fallback' };
  }

  try {
    const ext = options.preservePng ? 'png' : 'jpg';
    const scopeDir = scope === 'network' ? sanitizeSegment(network || 'network') : 'district';
    const fileName = `${sanitizeSegment(assetType)}_${Date.now()}_${Math.random()
      .toString(36)
      .slice(2, 6)}.${ext}`;
    const subPath = `certificates/${scopeDir}`;
    return await uploadDataUrlToGoogleDrive(dataUrl, { subPath, fileName, maxWidth: 1600 });
  } catch (err) {
    console.warn('Certificate asset Google Drive upload fallback to inline:', err?.message);
    return { url: dataUrl, storagePath: '', fileId: '', mode: 'inline_fallback' };
  }
};

/**
 * Compresses team/about member avatar and uploads to Google Drive if configured.
 * Falls back cleanly to compressed Data URL when Google Drive is not enabled yet.
 */
export const uploadTeamAvatar = async (file, { memberId = '' } = {}) => {
  const dataUrl = await compressIdPhoto(file, {
    maxWidth: 256,
    maxHeight: 256,
    quality: 0.8,
  });
  if (!isStorageUploadEnabled()) {
    return { url: dataUrl, storagePath: '', fileId: '', mode: 'inline_fallback' };
  }

  try {
    const fileName = `${sanitizeSegment(memberId || 'member')}_${Date.now()}.jpg`;
    return await uploadDataUrlToGoogleDrive(dataUrl, {
      subPath: 'team',
      fileName,
      maxWidth: 512,
    });
  } catch (err) {
    console.warn('Team avatar Google Drive upload fallback to inline:', err?.message);
    return { url: dataUrl, storagePath: '', fileId: '', mode: 'inline_fallback' };
  }
};

export const deleteStorageAsset = async (storagePath) => {
  const fileId = extractGoogleDriveFileId(storagePath);
  if (!fileId || !isStorageUploadEnabled()) return false;
  try {
    await postToAppsScript({ action: 'delete', fileId });
    driveDataUrlCache.delete(fileId);
    return true;
  } catch {
    return false;
  }
};

/**
 * Fetches a Google Drive image as a base64 Data URL via the Apps Script bridge (cached in memory).
 * Prevents CORS canvas tainting when exporting PDF/PNG with html2canvas / html2pdf.
 */
export const fetchDriveImageAsDataUrl = async (url) => {
  const fileId = extractGoogleDriveFileId(url);
  if (!fileId) return '';
  if (driveDataUrlCache.has(fileId)) {
    return driveDataUrlCache.get(fileId);
  }
  const cfg = getDriveStorageConfig();
  if (!isValidAppsScriptUrl(cfg.webAppUrl)) return '';
  try {
    const res = await postToAppsScript({ action: 'get_data_url', fileId });
    if (res?.dataUrl) {
      driveDataUrlCache.set(fileId, res.dataUrl);
      return res.dataUrl;
    }
    return '';
  } catch {
    return '';
  }
};

const waitForImageReady = (img) =>
  new Promise((resolve) => {
    if (img.complete && img.naturalWidth > 0) {
      resolve();
      return;
    }
    const done = () => {
      img.removeEventListener('load', done);
      img.removeEventListener('error', done);
      resolve();
    };
    img.addEventListener('load', done, { once: true });
    img.addEventListener('error', done, { once: true });
    setTimeout(done, 4000);
  });

/**
 * Temporarily swaps any Google Drive <img> src inside `rootEl` to cached Data URLs
 * while running `fn()`, then restores the original src attributes afterwards.
 */
export const withInlineDriveImages = async (rootEl, fn) => {
  if (!rootEl || typeof fn !== 'function') {
    return typeof fn === 'function' ? fn() : undefined;
  }
  const imgs = Array.from(rootEl.querySelectorAll('img'));
  const replacements = [];

  await Promise.all(
    imgs.map(async (img) => {
      const origSrc = img.getAttribute('src') || '';
      if (!isGoogleDriveImageUrl(origSrc)) return;
      const dataUrl = await fetchDriveImageAsDataUrl(origSrc);
      if (!dataUrl) return;
      replacements.push({ img, origSrc, origCrossOrigin: img.getAttribute('crossorigin') });
      img.removeAttribute('crossorigin');
      img.setAttribute('src', dataUrl);
      await waitForImageReady(img);
    })
  );

  try {
    return await fn();
  } finally {
    replacements.forEach(({ img, origSrc, origCrossOrigin }) => {
      if (origCrossOrigin !== null) img.setAttribute('crossorigin', origCrossOrigin);
      img.setAttribute('src', origSrc);
    });
  }
};
