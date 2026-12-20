/**
 * Silapa Google Drive Image Storage Bridge (Code.gs)
 * ฟรี 100% — ไม่ต้องเปิด Firebase Blaze และไม่ต้องผูกบัตรเครดิต
 *
 * วิธีติดตั้ง:
 * 1. เปิด https://script.google.com แล้วกด "โครงการใหม่" (New project)
 * 2. ลบโค้ดเดิมออกทั้งหมด แล้ววางโค้ดนี้ลงไปแทน
 * 3. กรอก DEFAULT_FOLDER_ID (รหัสโฟลเดอร์ Google Drive) และ UPLOAD_SECRET (ไม่บังคับ)
 *    หรือคัดลอกโค้ดที่กรอกค่าให้แล้วจากหน้า แอดมินสูงสุด > ตั้งค่าทั่วไป > Google Drive Storage
 * 4. กด "ทำให้ใช้งานได้" (Deploy) > "การทำให้ใช้งานได้รายการใหม่" (New deployment)
 * 5. เลือกประเภท "เว็บแอป" (Web app)
 *    - ดำเนินการในฐานะ (Execute as): ฉัน (Me)
 *    - ผู้ที่มีสิทธิ์เข้าถึง (Who has access): ทุกคน (Anyone)
 * 6. คัดลอก URL ที่ลงท้ายด้วย /exec ไปวางในหน้า แอดมินสูงสุด > ตั้งค่าทั่วไป > Google Drive Storage
 */

var CONFIG = {
  DEFAULT_FOLDER_ID: "",
  UPLOAD_SECRET: "",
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
