# แผนปรับปรุงและยกระดับระบบ Silapa (`plan-upgrade.md`)

เอกสารติดตามความคืบหน้าการแก้ไขข้อบกพร่องด้านสถาปัตยกรรม ความปลอดภัย และประสิทธิภาพทั้ง 10 ข้อ จากการตรวจสอบระบบวันที่ 1 ธันวาคม 2569

> **สัญลักษณ์สถานะ:**
> - `[x]` แก้ไขและตรวจสอบแล้ว
> - `[ ]` รอดำเนินการ
> - `[-]` ข้ามไว้ก่อนตามแผนผู้ใช้

---

## สรุปภาพรวมความคืบหน้า

| ข้อ | ระดับ | หัวข้อ | สถานะ | หมายเหตุ |
| :--- | :---: | :--- | :---: | :--- |
| **3** | 🔴 สูง | กฎ Firestore ครอบคลุม Collection เกียรติบัตร + แจ้ง Error ชัดเจน | `[x]` แก้ไขแล้ว | เพิ่มใน `firestore.rules` + Deploy rules + โยน error ใน `firestore.js` |
| **4** | 🔴 สูง | ป้องกันการเขียนทับข้ามเครือข่าย (Workflow / ตารางแข่ง / คำร้อง) | `[x]` แก้ไขแล้ว | ใช้ per-key merge (`saveSingleScoringWorkflow`, `mergeCompetitionSchedules`) + `runTransaction` (`upsertChangeRequest`, `removeChangeRequest`) |
| **6** | 🟠 กลาง | เชื่อมต่อสวิตช์เปิด–ปิดรายเครือข่ายให้มีผลจริงทุกหน้า | `[x]` แก้ไขแล้ว | ปรับคีย์ใน `NetworkDashboardOverview.jsx` + เพิ่ม `getEffectiveServiceFlag` ใน `scheduleUtils.js`, `Results.jsx`, `DownloadCertificate.jsx`, `ReportsHub.jsx` |
| **1** | 🔴 สูง | ยกระดับ `firestore.rules` แยกสิทธิ์ตามบทบาทและเครือข่าย (Firebase Auth) | `[x]` แก้ไขแล้ว | เขียน RBAC Rules ครบทุก Collection ผ่าน `request.auth` + `authProfiles/{uid}` (ป้องกัน self-escalation + บล็อก anonymous write + แยกสิทธิ์เครือข่าย/โรงเรียน) และ Deploy rules แล้ว |
| **2** | 🔴 สูง | ย้ายระบบล็อกอินไป Firebase Authentication และลบรหัสผ่าน Plaintext | `[x]` แก้ไขแล้ว | สร้าง `src/firebase/authService.js`, ลบ `admin1234` และรหัสผ่าน plaintext, ใช้ Firebase Auth + Secondary App provisioner + SHA-256 salted hash |
| **5** | 🟠 กลาง | แยก Collection `publishedResults` สำหรับสาธารณะ ไม่ส่งผลร่างไปเบราว์เซอร์ | `[x]` แก้ไขแล้ว | แยก `publishedResults` ซิงค์อัตโนมัติตอนประกาศ/ยกเลิกประกาศผล + ปิดอ่าน `results`/`networkResults` ดิบจากสาธารณะและโรงเรียนใน `firestore.rules` |
| **7** | 🟠 กลาง | อัปเดตผลคะแนนและสถานะแบบเรียลไทม์ (`onSnapshot` เฉพาะรายการที่เปิด) | `[x]` แก้ไขแล้ว | เพิ่ม `subscribeScoringWorkflows` + `subscribeCompetitionResults` ใน `firestore.js`, `CompetitionContext.jsx`, `MyScoringTasks.jsx` |
| **8** | 🟠 กลาง | ย้ายรูปภาพ Base64 ไป Firebase Storage | `[-]` ข้ามไว้ก่อน | รอผู้ใช้เปิดใช้งาน Firebase Storage |
| **9** | 🟡 ต่ำ | แยก Code-Splitting (`React.lazy` + Dynamic Import PDF/Canvas) ลดขนาด Bundle | `[x]` แก้ไขแล้ว | ลดขนาด initial bundle จาก `4,062 kB` เหลือ `1,608 kB` (gzip `365 kB`, ลดลง ~60%) และแยก `html2pdf` (`1,032 kB`) + `html2canvas-pro` (`249 kB`) โหลดเฉพาะตอนส่งออก |
| **10** | 🟡 ต่ำ | เพิ่ม Automated Unit Tests (Vitest) สำหรับเกณฑ์คะแนน/อันดับ/ล็อกสถานะ | `[x]` แก้ไขแล้ว | ติดตั้ง Vitest + สร้าง `src/__tests__/coreLogic.test.js` (`17/17` ผ่านครบ) |

---

## รายละเอียดแต่ละข้อ

### ชุดที่ 1: แก้ไขทันที (ข้อ 3, 4, 6) — ✅ ดำเนินการเสร็จสิ้น

- [x] **ข้อ 3: เพิ่มสิทธิ์ Collection เกียรติบัตรใน `firestore.rules` และแจ้ง Error เมื่อบันทึกไม่สำเร็จ**
  - เพิ่ม `issuedCertificates`, `certTemplates`, `certStaffRoster` ใน `firestore.rules` และ Deploy rules ขึ้นเซิร์ฟเวอร์จริง
  - ปรับ `firestore.js` ให้โยน error กลับเมื่อบันทึกเกียรติบัตรหรือแม่แบบไม่สำเร็จ แทนการกลืน error เงียบๆ

- [x] **ข้อ 4: ป้องกันการเขียนทับข้อมูลข้ามเครือข่าย (`scoring_workflows`, `competition_schedules`, `change_requests`)**
  - เปลี่ยนการบันทึก `scoring_workflows` และ `competition_schedules` จากการเขียนทับทั้งแผนที่ เป็นการ deep-merge เฉพาะคีย์รายการที่เปลี่ยน (`saveSingleScoringWorkflow`, `mergeCompetitionSchedules`)
  - เปลี่ยนการเพิ่ม/อนุมัติ/ปฏิเสธ/ลบ `change_requests` เป็น `runTransaction` บนเอกสาร `settings/change_requests` (`upsertChangeRequest`, `removeChangeRequest`) เพื่อกันคำร้องหายเมื่อหลายโรงเรียนยื่นพร้อมกัน

- [x] **ข้อ 6: เชื่อมต่อสวิตช์เปิด–ปิดบริการรายเครือข่ายให้มีผลจริงทุกหน้า**
  - ปรับชื่อคีย์ใน `NetworkDashboardOverview.jsx` เป็น `allowRegistration`, `allowEditParticipants`, `allowDownloadCertificates`, `allowViewResults` ให้ตรงกับ `scheduleUtils.js`
  - เพิ่ม `getEffectiveServiceFlag` ใน `scheduleUtils.js` และเชื่อมใน `Results.jsx`, `DownloadCertificate.jsx`, `ReportsHub.jsx`
  - เมื่อแอดมินเครือข่ายกดสลับสวิตช์ในหน้า `Results.jsx` หรือ `DownloadCertificate.jsx` ให้บันทึกเฉพาะเครือข่ายของตนเองผ่าน `updateNetworkSchedule` (ไม่กระทบเครือข่ายอื่นหรือระดับเขต)

---

### ชุดที่ 2: ความปลอดภัยระดับ Production (ข้อ 1, 2, 5) — ✅ ดำเนินการเสร็จสิ้น

- [x] **ข้อ 1 & ข้อ 2: ย้ายระบบผู้ใช้ไป Firebase Authentication + เขียน Firestore Rules แยกสิทธิ์จริง**
  - สร้าง `src/firebase/authService.js` สำหรับ Firebase Auth Email/Password (`toCanonicalAuthEmail`, `signInFirebaseWithPassword`, `provisionFirebaseAuthUser` ผ่าน secondary Firebase App เพื่อไม่ให้แอดมินหลุดเซสชัน, `syncAuthProfile` สำหรับ `authProfiles/{uid}` และ SHA-256 salted password hash)
  - ลบรหัสผ่านเริ่มต้น `admin1234` และ backdoor `123456`/`school1234` ออกจาก `AuthContext.jsx` และกรองฟิลด์ `password` ทิ้งก่อนบันทึกลง Firestore ใน `saveUser` / `updateUserDoc`
  - เขียน `firestore.rules` แยกสิทธิ์ RBAC ครบทุก Collection ตรวจ `request.auth != null` + `authProfiles/{request.auth.uid}` (ป้องกัน self-escalation, ปิดอ่าน `users` จากบุคคลทั่วไป, แยกสิทธิ์เครือข่าย/โรงเรียน) และ Deploy rules ขึ้นเซิร์ฟเวอร์จริงแล้ว

- [x] **ข้อ 5: แยกผลที่ประกาศแล้วลง `publishedResults` สำหรับผู้เยี่ยมชมและโรงเรียน**
  - เพิ่ม `getPublishedResults`, `syncPublishedResultsForCompetition`, `unpublishResultsForCompetition` ใน `src/firebase/firestore.js`
  - ผูกซิงค์อัตโนมัติใน `CompetitionContext.jsx` เมื่อกด "ประกาศผล" / "ยกเลิกประกาศผล" และให้ผู้เยี่ยมชม/โรงเรียนอ่านเฉพาะ `publishedResults` แทน `results`/`networkResults` ดิบ
  - ปิดสิทธิ์อ่าน `results` และ `networkResults` จากสาธารณะและโรงเรียนใน `firestore.rules` (อนุญาตเฉพาะ `scorer`, `network_admin`, `district_admin`, `super_admin`)

---

### ชุดที่ 3: ประสิทธิภาพและการทดสอบอัตโนมัติ (ข้อ 7, 9, 10) — ✅ ดำเนินการเสร็จสิ้น

- [x] **ข้อ 7: อัปเดตสถานะและผลคะแนนแบบเรียลไทม์ (`onSnapshot`)**
  - เพิ่ม `subscribeScoringWorkflows` (ฟังเอกสาร `settings/scoring_workflows` แบบเรียลไทม์ใน `CompetitionContext.jsx`) และ `subscribeCompetitionResults` (ฟังเฉพาะรายการแข่งขันที่กำลังเปิดตรวจ/กรอกคะแนนใน `MyScoringTasks.jsx` แล้ว merge ผ่าน `mergeLiveCompetitionResults`) ลดการชนกันเมื่อมีกรรมการหลายคนทำงานพร้อมกันโดยไม่เปลือง Firestore Reads

- [-] **ข้อ 8: ย้ายรูปภาพ Base64 ไปจัดเก็บบน Firebase Storage**
  - **ข้ามไว้ก่อนตามแผนผู้ใช้** (เตรียม `src/firebase/storageService.js`, `storage.rules`, `cors.json` ไว้เรียบร้อยแล้ว พร้อมเปิดใช้งานทันทีเมื่อผู้ใช้เปิด Billing/Storage ใน Firebase Console)

- [x] **ข้อ 9: แยก Code-Splitting (`React.lazy` + Dynamic Import)**
  - แยกทุกหน้าใน `src/App.jsx` (22 หน้า) ด้วย `React.lazy` + `<Suspense>`
  - เปลี่ยนการโหลด `html2canvas-pro` (`249 kB`) และ `html2pdf.js` (`1,032 kB`) เป็น Dynamic `import()` ในทุกไฟล์ (`CertificateDesigner.jsx`, `DownloadCertificate.jsx`, `CompetitionPrintModal.jsx`, `IdCardPrintModal.jsx`, `MatchDayDocsModal.jsx`)
  - ผลลัพธ์: ไฟล์ JS หลักตอนเปิดเว็บลดจาก `4,062.05 kB` เหลือ `1,589.19 kB` (`360.31 kB` gzip — ลดลง ~61%)

- [x] **ข้อ 10: เพิ่ม Unit Tests (Vitest)**
  - ติดตั้ง `vitest` และเพิ่มสคริปต์ `"test": "vitest run"` ใน `package.json`
  - สร้างชุดทดสอบอัตโนมัติใน `src/__tests__/coreLogic.test.js` ครอบคลุม `computeAwardLevel`, `normalizeMedalLevel`, `getOfficialRankLabel`, `getOfficialFullAwardText`, `resolveCertPlaceholders`, `formatCertNumber`, `buildCompetitionCertRecipients`, `evaluateTimeWindow`, `getNetworkScheduleStatus`, `getEffectiveServiceFlag`, `canUserEditNetworkData`, `isGmailAddress` และ `canAccess` — ทดสอบผ่านครบ `17/17` เคส

---

### ชุดที่ 4: ยกระดับความปลอดภัยรอบตรวจสอบ 2 ธันวาคม 2569 — ✅ ดำเนินการเสร็จสิ้น

- [x] **ปิดช่องโหว่ปลอม `authProfiles` / ยกระดับสิทธิ์ตัวเอง (`firestore.rules`)** — ลบ `canSelfSyncSchoolLogin` แบบเปิดสาธารณะ, ตรวจ `role`/`roles`/`tier`/`network`/`schoolId`/`schoolName`/`allowNetworkOverride`/`overrideNetworks`/`assigned*` ให้ตรงกับ `users` และตรวจ `email_verified`
- [x] **ล็อกสิทธิ์ `users` ระดับฐานข้อมูล + จำกัดสิทธิ์อ่านตามบทบาท** — แอดมินเขต/สูงสุดอ่านได้ทั้งหมด, แอดมินเครือข่ายอ่านได้เฉพาะเครือข่ายตนเอง, โรงเรียน/เจ้าหน้าที่คะแนนอ่านได้เฉพาะบัญชีตัวเอง, ล็อก `canSelfUpdateUserDoc` ห้ามแก้สิทธิ์/ห้ามโรงเรียนผูก Gmail เอง, เลิกบันทึก `passwordHash` ลง Firestore และซิงค์ session กับ Firebase Auth ทุกครั้งที่โหลดหน้า
- [x] **ล็อก `settings/config` และแยก `changeRequests/{reqId}` รายเอกสาร** — แอดมินเครือข่ายแก้ใน `settings/config` ได้เฉพาะ `networkSchedules.<เครือข่ายตนเอง>` ห้ามแตะ `systemLocks`; คำร้องย้ายไปเก็บรายเอกสารแยกเจ้าของสิทธิ์ชัดเจน
- [x] **จำกัดสิทธิ์เจ้าหน้าที่กรอกคะแนน (`scorer`) ใน `firestore.rules`** — เขียน `results`/`networkResults` ได้เฉพาะระดับ, เครือข่าย และหมวด/รายการที่ได้รับมอบหมายเท่านั้น
- [x] **นโยบายสมัครแอดมินโรงเรียน + แจ้งผูก Gmail + รออนุมัติ** — ปิดการล็อกอินด้วยรหัสโรงเรียน 10 หลักแบบเปิดสาธารณะ; โรงเรียนต้องกรอกรหัสโรงเรียน 10 หลัก + แจ้ง Gmail ที่ต้องการผูก + ตั้งรหัสผ่านใหม่ (ห้ามซ้ำรหัสโรงเรียน) แล้วให้ **แอดมินเครือข่าย / แอดมินเขตพื้นที่ / แอดมินสูงสุด** อนุมัติ แก้ไข ลบ และผูก Gmail ให้ได้ครบทั้ง 3 ระดับ

---

## รายการที่ยังไม่ได้ทำ / รอดำเนินการ (Backlog)

| ลำดับ | ระดับ | หัวข้อ | สถานะ | รายละเอียด / เงื่อนไขที่รอ |
| :---: | :---: | :--- | :---: | :--- |
| **1** | 🟠 กลาง | ย้ายรูปถ่ายผู้เข้าแข่งขันและพื้นหลังเกียรติบัตรจาก Base64 ไป Firebase Storage (เดิมข้อ 8) | `[ ]` รอดำเนินการ | เตรียม `src/firebase/storageService.js`, `storage.rules`, `cors.json` ไว้แล้ว — รอเปิดใช้งาน Firebase Storage (แผน Blaze) และตั้ง `VITE_ENABLE_FIREBASE_STORAGE=true` ใน `.env` เพื่อเลี่ยงข้อจำกัดขนาดเอกสาร Firestore 1 MB และเพิ่มความเร็วโหลดหน้า |
| **2** | 🟡 กลาง | เพิ่ม Automated Test Suite สำหรับ `firestore.rules` ด้วย Firebase Emulator | `[ ]` รอดำเนินการ | ปัจจุบันทดสอบกฎด้วยการยิง probe ตรวจบนกฎจริง (ผ่าน 17/17 เคส) — รอติดตั้ง Java Runtime บนเครื่องและเพิ่ม `@firebase/rules-unit-testing` เพื่อให้รันอัตโนมัติใน `npm test` ทุกครั้งก่อน deploy |
| **3** | 🟡 ต่ำ | จำกัดสิทธิ์การอัปเดตสถิติการดาวน์โหลดใน `issuedCertificates` | `[ ]` รอดำเนินการ | ปัจจุบัน `firestore.rules` อนุญาตให้ผู้เยี่ยมชมที่ไม่ได้ล็อกอินอัปเดตฟิลด์ `downloaded` / `downloadedAt` ได้ (ความเสี่ยงต่ำ ไม่กระทบข้อมูลเกียรติบัตร) — หากต้องการสถิติที่เชื่อถือได้ 100% ควรจำกัดให้เฉพาะผู้ใช้ที่ล็อกอิน หรือย้ายการนับไปที่ Cloud Function เมื่อเปิดแผน Blaze |
| **4** | 🟡 ต่ำ | ล้างฟิลด์ `password` / `passwordHash` ที่ค้างอยู่ในเอกสาร `users` เก่าบน Firestore | `[ ]` รอดำเนินการ | ระบบใหม่เลิกเขียนทั้ง `password` และ `passwordHash` ลง Firestore แล้ว (ใช้ Firebase Auth แทนทั้งหมด) — เหลือเฉพาะรันสคริปต์ด้วยบัญชี Super Admin เพื่อ `deleteField()` ฟิลด์เก่าที่อาจค้างในเอกสารเดิม |
| **5** | 🟡 ต่ำ | ย้ายคำร้องเก่าจาก `settings/change_requests` ไป `changeRequests/{reqId}` และลบโค้ดรองรับแบบเดิม | `[ ]` รอดำเนินการ | ปัจจุบัน `getChangeRequests` อ่านรวมจากทั้ง `changeRequests` (ใหม่) และ `settings/change_requests` (เก่า) เพื่อความเข้ากันได้ย้อนหลัง — เมื่อตรวจสอบว่าไม่มีคำร้องค้างในเอกสารเก่าแล้ว สามารถตัดส่วน legacy ออกได้ |
