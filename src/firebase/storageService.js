import { ref, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage';
import { storage, isMockFirebase } from './config';
import { compressIdPhoto } from '../utils/memberUtils';
import { compressCertImage } from '../utils/certificateThemes';

/**
 * Storage activation switch:
 * Currently false while Firebase Storage bucket is not activated yet.
 * Once Firebase Storage + billing is enabled and VITE_ENABLE_FIREBASE_STORAGE=true
 * is set in .env, all photo & certificate uploads seamlessly switch to Storage URLs.
 */
export const isStorageUploadEnabled = () =>
  Boolean(
    !isMockFirebase &&
      storage &&
      import.meta.env.VITE_ENABLE_FIREBASE_STORAGE === 'true'
  );

const sanitizeSegment = (val = '') =>
  String(val || 'general')
    .trim()
    .replace(/[^a-zA-Z0-9ก-๙_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 64) || 'general';

const dataUrlToBlob = (dataUrl) => {
  const parts = String(dataUrl || '').split(',');
  const mimeMatch = parts[0]?.match(/:(.*?);/);
  const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
  const binary = atob(parts[1] || '');
  const len = binary.length;
  const u8 = new Uint8Array(len);
  for (let i = 0; i < len; i += 1) {
    u8[i] = binary.charCodeAt(i);
  }
  return new Blob([u8], { type: mime });
};

/**
 * Compresses an ID photo (220x280 JPEG) and uploads to Firebase Storage if enabled.
 * Falls back cleanly to compressed Data URL when Storage is not active yet.
 */
export const uploadMemberPhoto = async (
  file,
  { stage = 'network', network = '', schoolId = '', memberType = 'student' } = {}
) => {
  const dataUrl = await compressIdPhoto(file);
  if (!isStorageUploadEnabled()) {
    return { url: dataUrl, storagePath: '', mode: 'inline_fallback' };
  }

  try {
    const scopeDir = sanitizeSegment(schoolId || network || 'shared');
    const fileName = `${sanitizeSegment(memberType)}_${Date.now()}_${Math.random()
      .toString(36)
      .slice(2, 7)}.jpg`;
    const storagePath = `silapa/photos/${sanitizeSegment(stage)}/${scopeDir}/${fileName}`;
    const storageRef = ref(storage, storagePath);
    const blob = dataUrlToBlob(dataUrl);

    await uploadBytes(storageRef, blob, {
      contentType: 'image/jpeg',
      cacheControl: 'public, max-age=31536000',
    });
    const url = await getDownloadURL(storageRef);
    return { url, storagePath, mode: 'storage' };
  } catch (err) {
    console.warn('Firebase Storage upload fallback to compressed inline JPEG:', err?.message);
    return { url: dataUrl, storagePath: '', mode: 'inline_fallback' };
  }
};

/**
 * Compresses certificate graphic (background/logo/signature) and uploads to Firebase Storage if enabled.
 * Falls back cleanly to compressed Data URL when Storage is not active yet.
 */
export const uploadCertificateAsset = async (
  file,
  options = {},
  { scope = 'district', network = '', assetType = 'asset' } = {}
) => {
  const dataUrl = await compressCertImage(file, options);
  if (!isStorageUploadEnabled()) {
    return { url: dataUrl, storagePath: '', mode: 'inline_fallback' };
  }

  try {
    const ext = options.preservePng ? 'png' : 'jpg';
    const contentType = options.preservePng ? 'image/png' : 'image/jpeg';
    const scopeDir = scope === 'network' ? sanitizeSegment(network || 'network') : 'district';
    const fileName = `${sanitizeSegment(assetType)}_${Date.now()}_${Math.random()
      .toString(36)
      .slice(2, 6)}.${ext}`;
    const storagePath = `silapa/certificates/${scopeDir}/${fileName}`;
    const storageRef = ref(storage, storagePath);
    const blob = dataUrlToBlob(dataUrl);

    await uploadBytes(storageRef, blob, {
      contentType,
      cacheControl: 'public, max-age=31536000',
    });
    const url = await getDownloadURL(storageRef);
    return { url, storagePath, mode: 'storage' };
  } catch (err) {
    console.warn('Certificate asset Storage upload fallback to inline:', err?.message);
    return { url: dataUrl, storagePath: '', mode: 'inline_fallback' };
  }
};

export const deleteStorageAsset = async (storagePath) => {
  if (!storagePath || !isStorageUploadEnabled()) return false;
  try {
    await deleteObject(ref(storage, storagePath));
    return true;
  } catch {
    return false;
  }
};
