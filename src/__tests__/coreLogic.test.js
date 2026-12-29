import { describe, it, expect, vi } from 'vitest';

vi.mock('../firebase/config', () => ({
  db: null,
  isMockFirebase: false,
}));

import { getTopScoreTieInfo, sortAndRankResults } from '../context/CompetitionContext';
import {
  computeAwardLevel,
  buildPublishedResultDocId,
  serializeFirestoreValue,
  TEST_DATA_RESET_COLLECTIONS,
  PRESERVED_MASTER_COLLECTIONS,
  filterNetworkScopedKeys,
} from '../firebase/firestore';
import {
  extractDriveFolderId,
  extractGoogleDriveFileId,
  normalizeDriveImageUrl,
  isGoogleDriveImageUrl,
  setDriveStorageConfig,
  getDriveStorageConfig,
  isStorageUploadEnabled,
  buildAppsScriptCode,
  testGoogleDriveConnection,
  deleteStorageAsset,
} from '../firebase/storageService';
import { groupUsersByRole, buildSchoolAdminStatusMap } from '../utils/userGroupUtils';
import {
  validateDirectOfflineRep,
  getCompetitionOfflineRepStatus,
} from '../utils/offlineRepUtils';
import {
  generateReadablePassword,
  buildUniqueNetworkLoginId,
  buildNetworkCoverageRows,
  buildPrintableNetworkCredsHtml,
  buildPrintableNetworkCredsBodyHtml,
  extractVaultPasswordMap,
} from '../utils/networkAdminCredsUtils';
import {
  toCanonicalAuthEmail,
  hashPasswordSha256,
  verifyPasswordHash,
} from '../firebase/authService';
import {
  canUserEditNetworkData,
  canAccess,
  getDefaultLanding,
  isGmailAddress,
  ROLES,
  SCORER_QUOTA,
  countActiveScorers,
  checkScorerQuota,
  getClaimedScorerAssignments,
  checkScorerAssignmentConflicts,
} from '../context/AuthContext';
import {
  normalizeMedalLevel,
  getOfficialRankLabel,
  getOfficialFullAwardText,
  resolveCertPlaceholders,
  formatCertNumber,
  buildCompetitionCertRecipients,
  ensureCertificateFontsLoaded,
  CERT_DECORATIVE_FONTS_URL,
  canAdminApproveCertScope,
  canApproveCompetitionCerts,
  filterCompetitionApprovalRecipients,
  isCommitteeCertInScope,
} from '../utils/certCanvasUtils';
import {
  evaluateTimeWindow,
  getEffectiveServiceFlag,
  getNetworkScheduleStatus,
  resolveCompetitionVenue,
  isCommitteeInScope,
  partitionCompetitionSchedulePatch,
  flattenCompetitionScheduleDoc,
} from '../utils/scheduleUtils';
import { isChunkLoadError, reloadOnceForChunkError } from '../utils/lazyWithRetry';
import {
  ABOUT_TEAM_GROUPS,
  DEFAULT_ABOUT_TEAM,
  buildMemberContacts,
  getEffectiveAboutTeam,
  getMemberBadgeText,
  getThaiInitials,
  findMatchingUserPhoto,
} from '../data/aboutTeamData';
import {
  buildNetworkDirectoryData,
  filterAndSortNetworkCards,
  buildNetworkHubLinks,
  getNetworkTheme,
  parseNetworkLabel,
  validateAccountNetworkMatch,
  isUserLockedToOwnNetwork,
  canUserAccessNetworkHub,
  getVisibleDirectoryCards,
  validateAccountLoginPortalRole,
} from '../utils/networkHubUtils';

describe('computeAwardLevel (เกณฑ์เหรียญรางวัลระดับ สพฐ.)', () => {
  it('assigns Gold / Silver / Bronze / Participation accurately at boundary scores', () => {
    expect(computeAwardLevel(100)).toBe('เหรียญทอง');
    expect(computeAwardLevel(80)).toBe('เหรียญทอง');
    expect(computeAwardLevel(79.9)).toBe('เหรียญเงิน');
    expect(computeAwardLevel(70)).toBe('เหรียญเงิน');
    expect(computeAwardLevel(69.9)).toBe('เหรียญทองแดง');
    expect(computeAwardLevel(60)).toBe('เหรียญทองแดง');
    expect(computeAwardLevel(59.9)).toBe('เข้าร่วมการแข่งขัน');
    expect(computeAwardLevel(0)).toBe('เข้าร่วมการแข่งขัน');
  });

  it('handles empty scores and absent/disqualified statuses', () => {
    expect(computeAwardLevel('')).toBe('');
    expect(computeAwardLevel(null)).toBe('');
    expect(computeAwardLevel(undefined)).toBe('');
    expect(computeAwardLevel(95, 'absent')).toBe('ไม่มาแข่ง');
    expect(computeAwardLevel(95, 'disqualified')).toBe('ถูกตัดสิทธิ์');
  });
});

describe('Official Rank & Full Award Text (เกณฑ์อันดับและข้อความบนเกียรติบัตร)', () => {
  it('formats top-3 placements and participation correctly', () => {
    expect(getOfficialRankLabel(1, 92)).toBe('ชนะเลิศ');
    expect(getOfficialRankLabel(2, 75)).toBe('รองชนะเลิศอันดับที่ 1');
    expect(getOfficialRankLabel(3, 65)).toBe('รองชนะเลิศอันดับที่ 2');
    expect(getOfficialRankLabel(4, 88)).toBe('เข้าร่วมการแข่งขัน');
  });

  it('demotes rank to เข้าร่วมการแข่งขัน when score is below 60', () => {
    expect(getOfficialRankLabel(1, 55)).toBe('เข้าร่วมการแข่งขัน');
    expect(getOfficialFullAwardText({ rank: 1, score: 55 })).toBe('เข้าร่วมการแข่งขัน');
  });

  it('combines rank and medal level cleanly in getOfficialFullAwardText', () => {
    expect(getOfficialFullAwardText({ rank: 1, score: 92 })).toBe('ชนะเลิศ ระดับเหรียญทอง');
    expect(getOfficialFullAwardText({ rank: 2, score: 75 })).toBe('รองชนะเลิศอันดับที่ 1 ระดับเหรียญเงิน');
    expect(getOfficialFullAwardText({ rank: 3, score: 65 })).toBe('รองชนะเลิศอันดับที่ 2 ระดับเหรียญทองแดง');
    expect(getOfficialFullAwardText({ rank: 4, score: 85 })).toBe('ระดับเหรียญทอง');
    expect(getOfficialFullAwardText({ rank: 1, score: 90, attendanceStatus: 'absent' })).toBe('');
    expect(getOfficialFullAwardText({ rank: 1, score: 90, attendanceStatus: 'disqualified' })).toBe('');
  });

  it('normalizes legacy "เข้าร่วม" medal labels', () => {
    expect(normalizeMedalLevel('เข้าร่วม', null)).toBe('เข้าร่วมการแข่งขัน');
    expect(normalizeMedalLevel('', 82)).toBe('เหรียญทอง');
  });
});

describe('Certificate Placeholders, Numbering & Recipient Builder', () => {
  it('avoids duplicate "ระดับ ระดับ" when template contains "ระดับ {{รางวัล}}"', () => {
    const resolvedGold = resolveCertPlaceholders(
      'ได้รับรางวัล ระดับ {{รางวัล}} รายการ {{รายการแข่งขัน}}',
      {
        score: 90,
        rank: 1,
        competitionName: 'การสร้างการ์ตูน ป.1-ป.3',
      }
    );
    expect(resolvedGold).toBe('ได้รับรางวัล ชนะเลิศ ระดับเหรียญทอง รายการ การสร้างการ์ตูน ป.1-ป.3');

    const resolvedRank4 = resolveCertPlaceholders('ได้รับรางวัล ระดับ{{รางวัล}}', {
      score: 84,
      rank: 4,
    });
    expect(resolvedRank4).toBe('ได้รับรางวัล ระดับเหรียญทอง');
  });

  it('formats certificate numbers in Arabic and Thai digits across shared/per_role modes', () => {
    expect(
      formatCertNumber({ mode: 'shared', prefix: 'สพป.ยส.1-69', padding: 4, numberType: 'arabic' }, 7, 'student')
    ).toBe('สพป.ยส.1-69-0007');

    expect(
      formatCertNumber({ mode: 'shared', prefix: 'สพป.ยส.1-69', padding: 4, numberType: 'thai' }, 12, 'student')
    ).toBe('สพป.ยส.๑-๖๙-๐๐๑๒');

    expect(
      formatCertNumber(
        {
          mode: 'per_role',
          padding: 3,
          noDash: true,
          numberType: 'arabic',
          rolePrefixes: { teacher: 'TC-69' },
        },
        5,
        'teacher'
      )
    ).toBe('TC-69 005');
  });

  it('builds student and teacher certificate recipients and excludes absent/disqualified entries', () => {
    const { students, teachers } = buildCompetitionCertRecipients({
      stage: 'network',
      network: 'ไตรมิตรสัมพันธ์',
      resultsList: [
        {
          id: 'res-1',
          competitionId: 'comp-1',
          competitionName: 'การคัดลายมือ ป.1-ป.3',
          schoolName: 'โรงเรียนบ้านค้อ',
          network: 'ไตรมิตรสัมพันธ์',
          score: 88,
          rank: 1,
          attendanceStatus: 'competed',
          students: [{ name: 'ด.ช.สมชาย ใจดี', level: 'ป.3' }],
          teachers: [{ name: 'นางสมหญิง รักเรียน' }],
        },
        {
          id: 'res-2',
          competitionId: 'comp-1',
          schoolName: 'โรงเรียนบ้านดอน',
          network: 'ไตรมิตรสัมพันธ์',
          score: 0,
          attendanceStatus: 'absent',
          students: [{ name: 'ด.ช.ไม่มา แข่ง' }],
          teachers: [{ name: 'นายครู ทดสอบ' }],
        },
      ],
    });

    expect(students).toHaveLength(1);
    expect(teachers).toHaveLength(1);
    expect(students[0].recipientKey).toBe('stu__network__ไตรมิตรสัมพันธ์__res-1__0');
    expect(students[0].fullAwardText).toBe('ชนะเลิศ ระดับเหรียญทอง');
    expect(teachers[0].recipientKey).toBe('tc__network__ไตรมิตรสัมพันธ์__res-1__0');
  });
});

describe('Schedule Time Windows & Per-Network Service Flags', () => {
  it('evaluates open, not_started, expired, and manual_closed windows accurately', () => {
    const now = new Date(2026, 10, 15, 12, 0, 0); // 15 Nov 2026 12:00

    expect(
      evaluateTimeWindow(
        { enabled: true, startAt: '2026-11-10T08:00', endAt: '2026-11-20T16:30' },
        now
      ).status
    ).toBe('open');

    expect(
      evaluateTimeWindow(
        { enabled: true, startAt: '2026-11-16T08:00', endAt: '2026-11-20T16:30' },
        now
      ).status
    ).toBe('not_started');

    expect(
      evaluateTimeWindow(
        { enabled: true, startAt: '2026-11-01T08:00', endAt: '2026-11-14T16:30' },
        now
      ).status
    ).toBe('expired');

    expect(
      evaluateTimeWindow(
        { enabled: false, startAt: '2026-11-10T08:00', endAt: '2026-11-20T16:30' },
        now
      ).status
    ).toBe('manual_closed');
  });

  it('isolates per-network service flags from other networks and district locks', () => {
    const systemLocks = {
      allowViewResults: false,
      allowDownloadCertificates: true,
    };
    const networkSchedules = {
      'เครือข่าย A': { allowViewResults: true, allowDownloadCertificates: false },
      'เครือข่าย B': { allowViewResults: false },
    };

    // Network A overrides global flags in both directions
    expect(getEffectiveServiceFlag('network', 'เครือข่าย A', 'allowViewResults', systemLocks, networkSchedules)).toBe(true);
    expect(getEffectiveServiceFlag('network', 'เครือข่าย A', 'allowDownloadCertificates', systemLocks, networkSchedules)).toBe(false);

    // Network B keeps allowViewResults false, inherits allowDownloadCertificates true from global
    expect(getEffectiveServiceFlag('network', 'เครือข่าย B', 'allowViewResults', systemLocks, networkSchedules)).toBe(false);
    expect(getEffectiveServiceFlag('network', 'เครือข่าย B', 'allowDownloadCertificates', systemLocks, networkSchedules)).toBe(true);

    // Unconfigured network falls back to systemLocks
    expect(getEffectiveServiceFlag('network', 'เครือข่าย C', 'allowViewResults', systemLocks, networkSchedules)).toBe(false);

    // District view always uses district systemLocks, never network overrides
    expect(getEffectiveServiceFlag('district', 'เครือข่าย A', 'allowViewResults', systemLocks, networkSchedules)).toBe(false);
    expect(getEffectiveServiceFlag('district', 'เครือข่าย A', 'allowDownloadCertificates', systemLocks, networkSchedules)).toBe(true);

    // ALL networks view returns true if any network enabled the flag
    expect(getEffectiveServiceFlag('network', 'ALL', 'allowViewResults', systemLocks, networkSchedules)).toBe(true);
  });

  it('blocks registration and edit for unconfigured or unopened network even when district is open', () => {
    const unconfigured = getNetworkScheduleStatus({}, '3 วารีราชเดช', { allowRegistration: true, allowEditParticipants: true });
    expect(unconfigured.isCustom).toBe(false);
    expect(unconfigured.isCompetitionOpen).toBe(false);
    expect(unconfigured.isActive).toBe(false);
    expect(unconfigured.stageMeta.id).toBe('inactive');
    expect(unconfigured.registration.isOpen).toBe(false);
    expect(unconfigured.registration.status).toBe('competition_not_open');
    expect(unconfigured.edit.isOpen).toBe(false);

    const configuredClosed = getNetworkScheduleStatus(
      { '3 วารีราชเดช': { isCompetitionOpen: false, allowRegistration: true, allowEditParticipants: true } },
      '3 วารีราชเดช',
      { allowRegistration: true }
    );
    expect(configuredClosed.registration.isOpen).toBe(false);
    expect(configuredClosed.edit.isOpen).toBe(false);

    const configuredOpen = getNetworkScheduleStatus(
      { '1 ไตรมิตรสัมพันธ์': { isCompetitionOpen: true, allowRegistration: true, allowEditParticipants: true } },
      '1 ไตรมิตรสัมพันธ์',
      { allowRegistration: false }
    );
    expect(configuredOpen.registration.isOpen).toBe(true);
    expect(configuredOpen.edit.isOpen).toBe(true);

    const closedByAdmin = getNetworkScheduleStatus(
      {
        '1 ไตรมิตรสัมพันธ์': {
          isCompetitionOpen: false,
          allowRegistration: false,
          allowEditParticipants: false,
          stageStatus: '',
        },
      },
      '1 ไตรมิตรสัมพันธ์',
      { allowRegistration: true, allowEditParticipants: true }
    );
    expect(closedByAdmin.isCompetitionOpen).toBe(false);
    expect(closedByAdmin.isActive).toBe(false);
    expect(closedByAdmin.registration.isOpen).toBe(false);
    expect(closedByAdmin.edit.isOpen).toBe(false);
    expect(closedByAdmin.stageMeta.id).toBe('inactive');
    expect(closedByAdmin.stageMeta.label).toBe('ยังไม่เปิดการแข่งขัน');
  });

  it('isolates network venues, strict committee scopes, and byNetwork schedule buckets', () => {
    const groupVenueMap = { 'ภาษาไทย': 'ร.ร.อนุบาลยโสธร (ระดับเขต)' };
    const netSchedules = { '3 วารีราชเดช': { venueName: 'ร.ร.บ้านวารี' } };

    // Never leak District venue into Network stage
    expect(
      resolveCompetitionVenue({
        stageView: 'network',
        group: 'ภาษาไทย',
        selectedNetwork: '3 วารีราชเดช',
        networkSchedules: netSchedules,
        groupVenueMap,
      })
    ).toBe('ร.ร.บ้านวารี');
    expect(
      resolveCompetitionVenue({
        stageView: 'network',
        group: 'ภาษาไทย',
        selectedNetwork: '1 ไตรมิตรสัมพันธ์',
        networkSchedules: netSchedules,
        groupVenueMap,
      })
    ).toBe('สนามแข่งประจำกลุ่มเครือข่าย (รอระบุ)');
    expect(
      resolveCompetitionVenue({
        stageView: 'network',
        group: 'ภาษาไทย',
        customVenue: 'อาคารอเนกประสงค์ ร.ร.บ้านกุด',
        selectedNetwork: '1 ไตรมิตรสัมพันธ์',
        networkSchedules: netSchedules,
        groupVenueMap,
      })
    ).toBe('อาคารอเนกประสงค์ ร.ร.บ้านกุด');
    expect(
      resolveCompetitionVenue({
        stageView: 'district',
        group: 'ภาษาไทย',
        groupVenueMap,
      })
    ).toBe('ร.ร.อนุบาลยโสธร (ระดับเขต)');

    // Strict committee network isolation (rejects blank network & other networks)
    expect(
      isCommitteeInScope(
        { stage: 'network', network: '', status: 'approved', group: 'ภาษาไทย' },
        { stageView: 'network', selectedNetwork: '3 วารีราชเดช', competitionId: 'c1', compGroup: 'ภาษาไทย' }
      )
    ).toBe(false);
    expect(
      isCommitteeInScope(
        { stage: 'network', network: '2 ยศบดินทร์', status: 'approved', group: 'ภาษาไทย' },
        { stageView: 'network', selectedNetwork: '3 วารีราชเดช', competitionId: 'c1', compGroup: 'ภาษาไทย' }
      )
    ).toBe(false);
    expect(
      isCommitteeInScope(
        { stage: 'network', network: '3 วารีราชเดช', status: 'approved', group: 'ภาษาไทย' },
        { stageView: 'network', selectedNetwork: '3 วารีราชเดช', competitionId: 'c1', compGroup: 'ภาษาไทย' }
      )
    ).toBe(true);

    // Partition & flatten byNetwork buckets
    const partitioned = partitionCompetitionSchedulePatch({
      'network__3 วารีราชเดช__c1': { venue: 'ร.ร.บ้านวารี' },
      'district__c1': { venue: 'ร.ร.อนุบาลยโสธร' },
    });
    expect(partitioned.byNetwork['3 วารีราชเดช']['network__3 วารีราชเดช__c1']).toEqual({ venue: 'ร.ร.บ้านวารี' });
    expect(partitioned.items['district__c1']).toEqual({ venue: 'ร.ร.อนุบาลยโสธร' });

    const flat = flattenCompetitionScheduleDoc({
      items: { 'network__3 วารีราชเดช__c1': { venue: 'ค่าเดิม' }, 'district__c1': { venue: 'เขต' } },
      byNetwork: { '3 วารีราชเดช': { 'network__3 วารีราชเดช__c1': { venue: 'ค่าใหม่' } } },
    });
    expect(flat['network__3 วารีราชเดช__c1']).toEqual({ venue: 'ค่าใหม่' });
    expect(flat['district__c1']).toEqual({ venue: 'เขต' });
  });
});

describe('Firebase Auth Helpers & Published Results Projection (Batch 2)', () => {
  it('normalizes login IDs and emails to canonical Firebase Auth emails', () => {
    expect(toCanonicalAuthEmail('1035430001')).toBe('1035430001@silapa.local');
    expect(toCanonicalAuthEmail('Admin')).toBe('admin@silapa.local');
    expect(toCanonicalAuthEmail('Teacher@Gmail.com ')).toBe('teacher@gmail.com');
    expect(toCanonicalAuthEmail('')).toBe('');
  });

  it('hashes and verifies passwords with unique salts via SHA-256 (no plaintext)', async () => {
    const h1 = await hashPasswordSha256('Silapa@2569');
    const h2 = await hashPasswordSha256('Silapa@2569');
    expect(h1.startsWith('sha256:')).toBe(true);
    expect(h1).not.toBe(h2); // unique random salt per hash
    expect(await verifyPasswordHash('Silapa@2569', h1)).toBe(true);
    expect(await verifyPasswordHash('Silapa@2569', h2)).toBe(true);
    expect(await verifyPasswordHash('wrong-pass', h1)).toBe(false);
  });

  it('generates deterministic stage-scoped IDs for publishedResults', () => {
    expect(buildPublishedResultDocId('district', 'res-101')).toBe('district__res-101');
    expect(buildPublishedResultDocId('network', 'nres-202')).toBe('network__nres-202');
  });

  it('enforces District Admin Read-Only by default with Super Admin emergency network override', () => {
    const superAdmin = { role: ROLES.SUPER_ADMIN, roles: [ROLES.SUPER_ADMIN] };
    const netAdmin = { role: ROLES.NETWORK_ADMIN, roles: [ROLES.NETWORK_ADMIN], network: '1 ไตรมิตรสัมพันธ์' };
    const districtDefault = { role: ROLES.DISTRICT_ADMIN, roles: [ROLES.DISTRICT_ADMIN] };
    const districtOverrideAll = {
      role: ROLES.DISTRICT_ADMIN,
      roles: [ROLES.DISTRICT_ADMIN],
      allowNetworkOverride: true,
      overrideNetworks: [],
    };
    const districtOverrideScoped = {
      role: ROLES.DISTRICT_ADMIN,
      roles: [ROLES.DISTRICT_ADMIN],
      allowNetworkOverride: true,
      overrideNetworks: ['1 ไตรมิตรสัมพันธ์'],
    };

    expect(canUserEditNetworkData(superAdmin, '2 ยศบดินทร์')).toBe(true);
    expect(canUserEditNetworkData(netAdmin, '1 ไตรมิตรสัมพันธ์')).toBe(true);
    expect(canUserEditNetworkData(netAdmin, '2 ยศบดินทร์')).toBe(false);
    expect(canUserEditNetworkData(districtDefault, '1 ไตรมิตรสัมพันธ์')).toBe(false);
    expect(canUserEditNetworkData(districtOverrideAll, '2 ยศบดินทร์')).toBe(true);
    expect(canUserEditNetworkData(districtOverrideScoped, '1 ไตรมิตรสัมพันธ์')).toBe(true);
    expect(canUserEditNetworkData(districtOverrideScoped, '2 ยศบดินทร์')).toBe(false);
  });

  it('validates Gmail addresses and role access for user management & approvals', () => {
    expect(isGmailAddress('teacher@gmail.com')).toBe(true);
    expect(isGmailAddress('School.Admin@GOOGLEMAIL.COM ')).toBe(true);
    expect(isGmailAddress('teacher@silapa.go.th')).toBe(false);
    expect(isGmailAddress('')).toBe(false);

    // Network Admin, District Admin & Super Admin can manage/approve their scoped accounts
    expect(canAccess(ROLES.SUPER_ADMIN, 'user_management')).toBe(true);
    expect(canAccess(ROLES.DISTRICT_ADMIN, 'user_management')).toBe(true);
    expect(canAccess(ROLES.NETWORK_ADMIN, 'user_management')).toBe(false);
    expect(canAccess(ROLES.NETWORK_ADMIN, 'manage_network_users')).toBe(true);
    expect(canAccess(ROLES.SCHOOL_ADMIN, 'manage_network_users')).toBe(false);
    expect(canAccess(ROLES.SCORER, 'manage_network_users')).toBe(false);
  });

  it('enforces scorer appointment quotas (5 per network, 10 district-wide)', () => {
    expect(SCORER_QUOTA.network).toBe(5);
    expect(SCORER_QUOTA.district).toBe(10);

    const netAScorers = Array.from({ length: 5 }, (_, i) => ({
      uid: `ns-a-${i + 1}`,
      roles: [ROLES.SCORER],
      assignedStage: 'network',
      network: '1 ไตรมิตรสัมพันธ์',
      status: 'active',
    }));
    const suspendedNetA = {
      uid: 'ns-a-susp',
      roles: [ROLES.SCORER],
      assignedStage: 'network',
      network: '1 ไตรมิตรสัมพันธ์',
      status: 'suspended',
    };
    const districtScorers = Array.from({ length: 10 }, (_, i) => ({
      uid: `ds-${i + 1}`,
      roles: [ROLES.SCORER],
      assignedStage: i === 9 ? 'both' : 'district',
      network: i === 9 ? '2 ยศบดินทร์' : '',
      status: 'active',
    }));
    const users = [...netAScorers, suspendedNetA, ...districtScorers];

    // Network A is full (5/5), suspended scorer excluded
    expect(countActiveScorers(users, { stage: 'network', network: '1 ไตรมิตรสัมพันธ์' })).toBe(5);
    expect(
      checkScorerQuota(users, {
        roles: [ROLES.SCORER],
        assignedStage: 'network',
        network: '1 ไตรมิตรสัมพันธ์',
      }).ok
    ).toBe(false);

    // Editing an existing active scorer in Network A is allowed via excludeUid
    expect(
      checkScorerQuota(users, {
        roles: [ROLES.SCORER],
        assignedStage: 'network',
        network: '1 ไตรมิตรสัมพันธ์',
        excludeUid: 'ns-a-1',
      }).ok
    ).toBe(true);

    // Network B only has 1 ('both' scorer) so adding another network scorer is allowed
    expect(countActiveScorers(users, { stage: 'network', network: '2 ยศบดินทร์' })).toBe(1);
    expect(
      checkScorerQuota(users, {
        roles: [ROLES.SCORER],
        assignedStage: 'network',
        network: '2 ยศบดินทร์',
      }).ok
    ).toBe(true);

    // District is full (10/10, including 'both')
    expect(countActiveScorers(users, { stage: 'district' })).toBe(10);
    expect(
      checkScorerQuota(users, {
        roles: [ROLES.SCORER],
        assignedStage: 'district',
      }).ok
    ).toBe(false);

    // Editing an existing district scorer is allowed via excludeUid
    expect(
      checkScorerQuota(users, {
        roles: [ROLES.SCORER],
        assignedStage: 'district',
        excludeUid: 'ds-1',
      }).ok
    ).toBe(true);

    // Non-scorer roles are never blocked by scorer quotas
    expect(
      checkScorerQuota(users, {
        roles: [ROLES.SCHOOL_ADMIN],
        network: '1 ไตรมิตรสัมพันธ์',
      }).ok
    ).toBe(true);
  });

  it('detects stale Vite lazy chunk errors and reloads safely at most once within cooldown', () => {
    expect(isChunkLoadError(new TypeError('Failed to fetch dynamically imported module: https://silapa.web.app/assets/Foo.js'))).toBe(true);
    expect(isChunkLoadError(new Error('Importing a module script failed.'))).toBe(true);
    expect(isChunkLoadError(new Error('Unable to preload CSS for /assets/index.css'))).toBe(true);
    expect(isChunkLoadError(new Error('Cannot read properties of undefined'))).toBe(false);

    const store = new Map();
    const mockStorage = {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, v),
    };
    const reloadSpy = vi.fn();

    // First failure triggers reload
    expect(reloadOnceForChunkError(mockStorage, reloadSpy, 100000)).toBe(true);
    expect(reloadSpy).toHaveBeenCalledTimes(1);

    // Immediate second failure within 15s cooldown does NOT loop
    expect(reloadOnceForChunkError(mockStorage, reloadSpy, 105000)).toBe(false);
    expect(reloadSpy).toHaveBeenCalledTimes(1);

    // After cooldown expires, reload is allowed again
    expect(reloadOnceForChunkError(mockStorage, reloadSpy, 120000)).toBe(true);
    expect(reloadSpy).toHaveBeenCalledTimes(2);
  });

  it('enforces strict 1:1 exclusive scorer assignments per scope and unlocks suspended scorers', () => {
    const comps = [
      { id: 'c-thai-1', group: 'ภาษาไทย', name: 'คัดลายมือ ป.1-3' },
      { id: 'c-math-1', group: 'คณิตศาสตร์', name: 'คิดเลขเร็ว ป.1-3' },
      { id: 'c-math-2', group: 'คณิตศาสตร์', name: 'ซูโดกุ ป.4-6' },
    ];
    const users = [
      {
        uid: 'net1-scorer-a',
        displayName: 'ครูเอ เครือข่าย 1',
        roles: [ROLES.SCORER],
        assignedStage: 'network',
        network: '1 ไตรมิตรสัมพันธ์',
        assignedGroups: ['ภาษาไทย'],
        assignedCompetitions: ['c-math-1'],
        status: 'active',
      },
      {
        uid: 'net1-scorer-suspended',
        displayName: 'ครูระงับ',
        roles: [ROLES.SCORER],
        assignedStage: 'network',
        network: '1 ไตรมิตรสัมพันธ์',
        assignedGroups: ['วิทยาศาสตร์'],
        assignedCompetitions: [],
        status: 'suspended',
      },
      {
        uid: 'dist-scorer-a',
        displayName: 'ศน.เขต 1',
        roles: [ROLES.SCORER],
        assignedStage: 'district',
        network: '',
        assignedGroups: ['ภาษาไทย'],
        assignedCompetitions: [],
        status: 'active',
      },
    ];

    // Network 1: ภาษาไทย is claimed by ครูเอ, คณิตศาสตร์ has c-math-1 claimed, วิทยาศาสตร์ is unlocked (suspended)
    const net1Claimed = getClaimedScorerAssignments(users, {
      stage: 'network',
      network: '1 ไตรมิตรสัมพันธ์',
      competitions: comps,
    });
    expect(net1Claimed.claimedGroups['ภาษาไทย']?.displayName).toBe('ครูเอ เครือข่าย 1');
    expect(net1Claimed.claimedCompetitions['c-thai-1']?.via).toBe('group');
    expect(net1Claimed.claimedCompetitions['c-math-1']?.via).toBe('competition');
    expect(net1Claimed.claimedCompetitions['c-math-2']).toBeUndefined();
    expect(net1Claimed.claimedGroupsBySpecific['คณิตศาสตร์']).toHaveLength(1);
    expect(net1Claimed.claimedGroups['วิทยาศาสตร์']).toBeUndefined();

    // Another scorer in Network 1 CANNOT claim ภาษาไทย, whole คณิตศาสตร์, or c-math-1; CAN claim c-math-2 or วิทยาศาสตร์
    expect(
      checkScorerAssignmentConflicts(users, {
        roles: [ROLES.SCORER],
        assignedStage: 'network',
        network: '1 ไตรมิตรสัมพันธ์',
        assignedGroups: ['ภาษาไทย'],
        competitions: comps,
      }).ok
    ).toBe(false);
    expect(
      checkScorerAssignmentConflicts(users, {
        roles: [ROLES.SCORER],
        assignedStage: 'network',
        network: '1 ไตรมิตรสัมพันธ์',
        assignedGroups: ['คณิตศาสตร์'],
        competitions: comps,
      }).ok
    ).toBe(false);
    expect(
      checkScorerAssignmentConflicts(users, {
        roles: [ROLES.SCORER],
        assignedStage: 'network',
        network: '1 ไตรมิตรสัมพันธ์',
        assignedCompetitions: ['c-math-2'],
        assignedGroups: ['วิทยาศาสตร์'],
        competitions: comps,
      }).ok
    ).toBe(true);

    // Network 2 is completely isolated from Network 1 and District
    expect(
      checkScorerAssignmentConflicts(users, {
        roles: [ROLES.SCORER],
        assignedStage: 'network',
        network: '2 ยศบดินทร์',
        assignedGroups: ['ภาษาไทย', 'คณิตศาสตร์'],
        competitions: comps,
      }).ok
    ).toBe(true);

    // District: ภาษาไทย is claimed by ศน.เขต 1; editing self via excludeUid is allowed
    expect(
      checkScorerAssignmentConflicts(users, {
        roles: [ROLES.SCORER],
        assignedStage: 'district',
        assignedGroups: ['ภาษาไทย'],
        competitions: comps,
      }).ok
    ).toBe(false);
    expect(
      checkScorerAssignmentConflicts(users, {
        roles: [ROLES.SCORER],
        assignedStage: 'district',
        assignedGroups: ['ภาษาไทย'],
        excludeUid: 'dist-scorer-a',
        competitions: comps,
      }).ok
    ).toBe(true);
  });

  it('strictly restricts school_admin from network, district, and admin-only features', () => {
    expect(getDefaultLanding(ROLES.SCHOOL_ADMIN)).toBe('/school-dashboard');
    expect(canAccess(ROLES.SCHOOL_ADMIN, 'register_students')).toBe(true);
    expect(canAccess(ROLES.SCHOOL_ADMIN, 'view_own_school')).toBe(true);

    const restrictedFeatures = [
      'approve_school_entries',
      'record_network_results',
      'transfer_to_district',
      'manage_network_users',
      'certificate_designer',
      'district_dashboard',
      'user_management',
      'system_settings',
    ];
    for (const feat of restrictedFeatures) {
      expect(canAccess(ROLES.SCHOOL_ADMIN, feat)).toBe(false);
    }
  });

  it('detects rank #1 score ties and prevents assigning sole representative or #2 split', () => {
    const tiedTop = [
      { id: 'r1', schoolName: 'โรงเรียน ก', score: 85, attendanceStatus: 'competed', isSelectedForDistrict: true },
      { id: 'r2', schoolName: 'โรงเรียน ข', score: 85, attendanceStatus: 'competed', isSelectedForDistrict: false },
      { id: 'r3', schoolName: 'โรงเรียน ค', score: 78, attendanceStatus: 'competed', isSelectedForDistrict: false },
    ];
    const tieInfo = getTopScoreTieInfo(tiedTop);
    expect(tieInfo.hasTopScoreTie).toBe(true);
    expect(tieInfo.topScore).toBe(85);
    expect(tieInfo.tiedIds).toEqual(['r1', 'r2']);

    const rankedTied = sortAndRankResults(tiedTop, true);
    expect(rankedTied.find((r) => r.id === 'r1')?.rank).toBe(1);
    expect(rankedTied.find((r) => r.id === 'r2')?.rank).toBe(1);
    expect(rankedTied.find((r) => r.id === 'r1')?.isTopScoreTied).toBe(true);
    expect(rankedTied.find((r) => r.id === 'r2')?.isTopScoreTied).toBe(true);
    expect(rankedTied.find((r) => r.id === 'r1')?.isSelectedForDistrict).toBe(false);
    expect(rankedTied.find((r) => r.id === 'r2')?.isSelectedForDistrict).toBe(false);
    expect(rankedTied.find((r) => r.id === 'r3')?.rank).toBe(3);

    // Distinct top score resolves tie even if #2/#3 are tied
    const distinctTop = [
      { id: 'r1', schoolName: 'โรงเรียน ก', score: 90, attendanceStatus: 'competed', isSelectedForDistrict: true },
      { id: 'r2', schoolName: 'โรงเรียน ข', score: 85, attendanceStatus: 'competed', isSelectedForDistrict: false },
      { id: 'r3', schoolName: 'โรงเรียน ค', score: 85, attendanceStatus: 'competed', isSelectedForDistrict: false },
    ];
    expect(getTopScoreTieInfo(distinctTop).hasTopScoreTie).toBe(false);
    const rankedDistinct = sortAndRankResults(distinctTop, true);
    expect(rankedDistinct.find((r) => r.id === 'r1')?.rank).toBe(1);
    expect(rankedDistinct.find((r) => r.id === 'r1')?.isSelectedForDistrict).toBe(true);
  });

  it('orders About team groups (developer -> district_admin -> advisor) and pulls Gmail/name photos', () => {
    expect(ABOUT_TEAM_GROUPS.map((g) => g.id)).toEqual([
      'developer',
      'district_admin',
      'advisor',
    ]);

    expect(DEFAULT_ABOUT_TEAM).toHaveLength(10);
    const devs = DEFAULT_ABOUT_TEAM.filter((m) => m.group === 'developer');
    const admins = DEFAULT_ABOUT_TEAM.filter((m) => m.group === 'district_admin');
    const advisors = DEFAULT_ABOUT_TEAM.filter((m) => m.group === 'advisor');

    expect(devs).toHaveLength(3);
    expect(devs[0].name).toBe('นายศิวพล ลันละนา');
    expect(devs[0].isLead).toBe(true);
    expect(admins).toHaveLength(4);
    expect(advisors).toHaveLength(3);

    // Falls back to defaults when settings.aboutTeam is empty, overrides when provided
    expect(getEffectiveAboutTeam({})).toHaveLength(10);
    expect(
      getEffectiveAboutTeam({
        aboutTeam: [{ id: 'custom-1', group: 'developer', name: 'ทดสอบ ระบบ' }],
      })
    ).toEqual([{ id: 'custom-1', group: 'developer', name: 'ทดสอบ ระบบ' }]);

    expect(getThaiInitials('จ่าอากาศโทหญิงจันทิมา วงษ์กัณหา')).toBe('จว');

    const mockUsers = [
      {
        uid: 'u-1',
        displayName: 'ศิวพล ลันละนา',
        linkedGmail: 'Sivapol.Dev@gmail.com',
        googlePhotoURL: 'https://lh3.googleusercontent.com/sivapol.jpg',
      },
      {
        uid: 'u-2',
        displayName: 'นางสาวกรณิกา โอบอ้อม',
        email: 'kornika@school.ac.th',
        googlePhotoURL: 'https://lh3.googleusercontent.com/kornika.jpg',
      },
    ];

    // Match by linkedEmail case-insensitively
    const byEmailMatch = findMatchingUserPhoto(
      { name: 'Someone Else', linkedEmail: 'sivapol.dev@gmail.com' },
      mockUsers
    );
    expect(byEmailMatch?.photoUrl).toBe('https://lh3.googleusercontent.com/sivapol.jpg');

    // Fallback to Thai name matching ignoring honorifics
    const byNameMatch = findMatchingUserPhoto(
      { name: 'นายศิวพล ลันละนา', linkedEmail: '' },
      mockUsers
    );
    expect(byNameMatch?.photoUrl).toBe('https://lh3.googleusercontent.com/sivapol.jpg');
    expect(byNameMatch?.matchedEmail).toBe('Sivapol.Dev@gmail.com');

    const byNameMatch2 = findMatchingUserPhoto(
      { name: 'นางสาวกรณิกา โอบอ้อม', linkedEmail: '' },
      mockUsers
    );
    expect(byNameMatch2?.photoUrl).toBe('https://lh3.googleusercontent.com/kornika.jpg');

    // Resolves custom badge text, explicit empty override, and legacy isLead fallback
    expect(getMemberBadgeText({ leadLabel: 'ผู้ประสานงานหลัก', isLead: true })).toBe('ผู้ประสานงานหลัก');
    expect(getMemberBadgeText({ leadLabel: '  ที่ปรึกษากิตติมศักดิ์  ', isLead: false })).toBe('ที่ปรึกษากิตติมศักดิ์');
    expect(getMemberBadgeText({ leadLabel: '', isLead: true })).toBe('');
    expect(getMemberBadgeText({ isLead: true })).toBe('หัวหน้าทีมพัฒนา');
    expect(getMemberBadgeText({ isLead: false })).toBe('');

    // Builds optional public contact links (phone, Line ID / OA / URL, email)
    expect(buildMemberContacts({})).toEqual([]);
    expect(
      buildMemberContacts({
        phone: '081-234-5678',
        lineId: 'sivapol_dev',
        contactEmail: 'sivapol@example.com',
      })
    ).toEqual([
      { type: 'phone', label: '081-234-5678', href: 'tel:0812345678' },
      { type: 'line', label: 'sivapol_dev', href: 'https://line.me/ti/p/~sivapol_dev' },
      { type: 'email', label: 'sivapol@example.com', href: 'mailto:sivapol@example.com' },
    ]);
    expect(buildMemberContacts({ lineId: '@yasothon1' })).toEqual([
      { type: 'line', label: '@yasothon1', href: 'https://line.me/R/ti/p/%40yasothon1' },
    ]);
    expect(buildMemberContacts({ lineId: 'https://line.me/ti/p/abc123' })).toEqual([
      { type: 'line', label: 'https://line.me/ti/p/abc123', href: 'https://line.me/ti/p/abc123' },
    ]);
  });

  it('builds network hub directory cards, sorts active/user network first, and matches schools', () => {
    const groups = Array.from({ length: 18 }, (_, i) => `${i + 1} เครือข่ายที่${i + 1}`);
    const schools = [
      { id: '1035430001', name: 'โรงเรียนบ้านน้ำคำน้อย', district: 'เมืองยโสธร', network: groups[2] },
      { id: '1035430002', name: 'โรงเรียนอนุบาลยโสธร', district: 'เมืองยโสธร', network: groups[0] },
      { id: '1035430003', name: 'โรงเรียนบ้านกู่จาน', district: 'คำเขื่อนแก้ว', network: groups[17] },
    ];
    const networkSchedules = {
      [groups[17]]: { isCompetitionOpen: true, stageStatus: 'competing' },
      [groups[5]]: { isCompetitionOpen: true, stageStatus: 'registering' },
    };
    const networkRegistrations = [
      { id: 'reg-1', network: groups[17], status: 'approved' },
      { id: 'reg-2', network: groups[17], status: 'rejected' },
      { id: 'reg-3', network: groups[5], status: 'pending' },
    ];

    const cards = buildNetworkDirectoryData({
      networkGroups: groups,
      schools,
      networkSchedules,
      systemLocks: {},
      networkRegistrations,
    });
    expect(cards).toHaveLength(18);
    expect(cards[17].isActive).toBe(true);
    expect(cards[17].teamCount).toBe(1); // excludes rejected
    expect(cards[5].isActive).toBe(true);
    expect(cards[5].teamCount).toBe(1);
    expect(cards[0].isActive).toBe(false);

    // active_first pins user's affiliated network first, then competing, then registering
    const sortedActiveFirst = filterAndSortNetworkCards(cards, {
      sortMode: 'active_first',
      userNetwork: groups[2],
    });
    expect(sortedActiveFirst[0].netName).toBe(groups[2]);
    expect(sortedActiveFirst[1].netName).toBe(groups[17]);
    expect(sortedActiveFirst[2].netName).toBe(groups[5]);

    // numeric sort strictly orders 1..18
    const sortedNumeric = filterAndSortNetworkCards(cards, { sortMode: 'number' });
    expect(sortedNumeric[0].numberBadge).toBe(1);
    expect(sortedNumeric[17].numberBadge).toBe(18);

    // active filter keeps only active networks
    expect(filterAndSortNetworkCards(cards, { filter: 'active' })).toHaveLength(2);
    expect(filterAndSortNetworkCards(cards, { filter: 'competing' })).toHaveLength(1);

    // smart search by school name matches affiliated network and returns matchedSchools
    const bySchool = filterAndSortNetworkCards(cards, { query: 'น้ำคำน้อย' });
    expect(bySchool).toHaveLength(1);
    expect(bySchool[0].netName).toBe(groups[2]);
    expect(bySchool[0].matchedSchools[0].id).toBe('1035430001');

    // deep links preserve encoded network query parameter
    const links = buildNetworkHubLinks('3 วารีราชเดช');
    expect(links.hub).toBe('/network-hub?network=3%20%E0%B8%A7%E0%B8%B2%E0%B8%A3%E0%B8%B5%E0%B8%A3%E0%B8%B2%E0%B8%8A%E0%B9%80%E0%B8%94%E0%B8%8A');
    expect(links.participants).toContain('stage=network&network=3%20');
    expect(links.loginSchool).toContain('role=school&network=3%20');

    // per-network signature color themes & label parsing
    expect(parseNetworkLabel('10 พระธาตุกู่จาน')).toEqual({
      numberBadge: 10,
      displayName: 'พระธาตุกู่จาน',
      fullName: '10 พระธาตุกู่จาน',
    });
    expect(getNetworkTheme('1 ไตรมิตรสัมพันธ์').id).toBe('royal_blue');
    expect(getNetworkTheme('2 ยศบดินทร์').id).toBe('indigo_violet');
    expect(getNetworkTheme('10 พระธาตุกู่จาน').id).toBe('ocean_cyan');
    expect(getNetworkTheme('10 พระธาตุกู่จาน').id).not.toBe(getNetworkTheme('1 ไตรมิตรสัมพันธ์').id);

    // strict school/network account match guard
    expect(
      validateAccountNetworkMatch({
        user: { role: 'school_admin', schoolId: '1035430001', network: groups[2] },
        expectedNetwork: groups[2],
        schools,
      }).ok
    ).toBe(true);
    expect(
      validateAccountNetworkMatch({
        user: { role: 'school_admin', schoolId: '1035430001', network: '' },
        expectedNetwork: groups[0],
        schools,
      })
    ).toMatchObject({ ok: false, actualNetwork: groups[2] });
    expect(
      validateAccountNetworkMatch({
        user: { role: 'network_admin', network: groups[1] },
        expectedNetwork: groups[0],
        schools,
      })
    ).toMatchObject({ ok: false, actualNetwork: groups[1] });
    expect(
      validateAccountNetworkMatch({
        user: { roles: ['district_admin'], network: '' },
        expectedNetwork: groups[0],
        schools,
      }).ok
    ).toBe(true);
    expect(
      validateAccountNetworkMatch({
        user: { roles: ['super_admin'], network: '' },
        expectedNetwork: groups[0],
        schools,
      }).ok
    ).toBe(true);
  });

  it('strictly enforces role matching per login portal (blocks network/school on district & super_admin)', () => {
    const superAdmin = { roles: ['super_admin'] };
    const districtAdmin = { roles: ['district_admin'] };
    const centralAdmin = { role: 'central_admin' };
    const networkAdmin = { roles: ['network_admin'], network: '3 วารีราชเดช' };
    const schoolAdmin = { roles: ['school_admin'], network: '3 วารีราชเดช' };
    const scorer = { roles: ['scorer'], network: '3 วารีราชเดช' };

    // super_admin portal
    expect(validateAccountLoginPortalRole({ user: superAdmin, selectedRole: 'super_admin' }).ok).toBe(true);
    expect(validateAccountLoginPortalRole({ user: districtAdmin, selectedRole: 'super_admin' }).ok).toBe(false);
    expect(validateAccountLoginPortalRole({ user: networkAdmin, selectedRole: 'super_admin' }).ok).toBe(false);
    expect(validateAccountLoginPortalRole({ user: schoolAdmin, selectedRole: 'super_admin' }).ok).toBe(false);
    expect(validateAccountLoginPortalRole({ user: scorer, selectedRole: 'super_admin' }).ok).toBe(false);

    // district portal
    expect(validateAccountLoginPortalRole({ user: superAdmin, selectedRole: 'district' }).ok).toBe(true);
    expect(validateAccountLoginPortalRole({ user: districtAdmin, selectedRole: 'district' }).ok).toBe(true);
    expect(validateAccountLoginPortalRole({ user: centralAdmin, selectedRole: 'district' }).ok).toBe(true);
    expect(validateAccountLoginPortalRole({ user: networkAdmin, selectedRole: 'district' })).toMatchObject({
      ok: false,
      suggestedPortal: 'network',
    });
    expect(validateAccountLoginPortalRole({ user: schoolAdmin, selectedRole: 'district' })).toMatchObject({
      ok: false,
      suggestedPortal: 'school',
    });
    expect(validateAccountLoginPortalRole({ user: scorer, selectedRole: 'district' }).ok).toBe(false);

    // network portal
    expect(validateAccountLoginPortalRole({ user: networkAdmin, selectedRole: 'network' }).ok).toBe(true);
    expect(validateAccountLoginPortalRole({ user: districtAdmin, selectedRole: 'network' }).ok).toBe(true);
    expect(validateAccountLoginPortalRole({ user: schoolAdmin, selectedRole: 'network' }).ok).toBe(false);
    expect(validateAccountLoginPortalRole({ user: scorer, selectedRole: 'network' }).ok).toBe(false);

    // school portal
    expect(validateAccountLoginPortalRole({ user: schoolAdmin, selectedRole: 'school' }).ok).toBe(true);
    expect(validateAccountLoginPortalRole({ user: networkAdmin, selectedRole: 'school' }).ok).toBe(false);
    expect(validateAccountLoginPortalRole({ user: scorer, selectedRole: 'school' }).ok).toBe(false);

    // scorer portal
    expect(validateAccountLoginPortalRole({ user: scorer, selectedRole: 'scorer' }).ok).toBe(true);
    expect(validateAccountLoginPortalRole({ user: networkAdmin, selectedRole: 'scorer' }).ok).toBe(true);
    expect(validateAccountLoginPortalRole({ user: schoolAdmin, selectedRole: 'scorer' }).ok).toBe(false);
  });

  it('strictly locks network-scoped logged-in users to their own network directory & hub', () => {
    const sampleCards = [
      { netName: '1 ไตรมิตรสัมพันธ์' },
      { netName: '2 ยศบดินทร์' },
      { netName: '3 วารีราชเดช' },
    ];
    const netAdmin = { roles: ['network_admin'], network: '3 วารีราชเดช' };
    const schoolAdmin = { roles: ['school_admin'], network: '3 วารีราชเดช' };
    const districtAdmin = { roles: ['district_admin'], network: '' };
    const superAdmin = { roles: ['super_admin'], network: '' };
    const districtScorer = { roles: ['scorer'], network: '' };

    // Guest (not logged in)
    expect(isUserLockedToOwnNetwork({ user: null, roleTier: 0, userNetworkName: '' })).toBe(false);
    expect(
      canUserAccessNetworkHub({
        user: null,
        roleTier: 0,
        targetNetwork: '1 ไตรมิตรสัมพันธ์',
        userNetworkName: '',
      })
    ).toBe(true);
    expect(
      getVisibleDirectoryCards({ cards: sampleCards, user: null, roleTier: 0, userNetworkName: '' })
    ).toHaveLength(3);

    // Network admin (tier 2)
    expect(
      isUserLockedToOwnNetwork({ user: netAdmin, roleTier: 2, userNetworkName: '3 วารีราชเดช' })
    ).toBe(true);
    expect(
      canUserAccessNetworkHub({
        user: netAdmin,
        roleTier: 2,
        targetNetwork: '3 วารีราชเดช',
        userNetworkName: '3 วารีราชเดช',
      })
    ).toBe(true);
    expect(
      canUserAccessNetworkHub({
        user: netAdmin,
        roleTier: 2,
        targetNetwork: '1 ไตรมิตรสัมพันธ์',
        userNetworkName: '3 วารีราชเดช',
      })
    ).toBe(false);
    expect(
      getVisibleDirectoryCards({
        cards: sampleCards,
        user: netAdmin,
        roleTier: 2,
        userNetworkName: '3 วารีราชเดช',
      })
    ).toEqual([{ netName: '3 วารีราชเดช' }]);

    // School admin (tier 1)
    expect(
      isUserLockedToOwnNetwork({ user: schoolAdmin, roleTier: 1, userNetworkName: '3 วารีราชเดช' })
    ).toBe(true);
    expect(
      getVisibleDirectoryCards({
        cards: sampleCards,
        user: schoolAdmin,
        roleTier: 1,
        userNetworkName: '3 วารีราชเดช',
      })
    ).toEqual([{ netName: '3 วารีราชเดช' }]);

    // District & Super Admins (tier 3 & 4)
    expect(
      isUserLockedToOwnNetwork({ user: districtAdmin, roleTier: 3, userNetworkName: '3 วารีราชเดช' })
    ).toBe(false);
    expect(
      isUserLockedToOwnNetwork({ user: superAdmin, roleTier: 4, userNetworkName: '3 วารีราชเดช' })
    ).toBe(false);
    expect(
      getVisibleDirectoryCards({
        cards: sampleCards,
        user: districtAdmin,
        roleTier: 3,
        userNetworkName: '3 วารีราชเดช',
      })
    ).toHaveLength(3);

    // District scorer (tier 1, no network)
    expect(
      isUserLockedToOwnNetwork({ user: districtScorer, roleTier: 1, userNetworkName: '' })
    ).toBe(false);
  });
});

describe('Google Drive image storage service', () => {
  it('extracts Google Drive folder IDs from URLs and raw IDs', () => {
    const rawId = '1AbCdEfGhIjKlMnOpQrStUvWxYz12345';
    expect(extractDriveFolderId(rawId)).toBe(rawId);
    expect(
      extractDriveFolderId(`https://drive.google.com/drive/folders/${rawId}?usp=sharing`)
    ).toBe(rawId);
    expect(
      extractDriveFolderId(`https://drive.google.com/drive/u/0/folders/${rawId}`)
    ).toBe(rawId);
    expect(extractDriveFolderId('https://example.com/not-a-drive-folder')).toBe('');
  });

  it('extracts file IDs and normalizes Google Drive image links', () => {
    const fileId = '1ZyXwVuTsRqPoNmLkJiHgFeDcBa98765';
    expect(extractGoogleDriveFileId(`gdrive:${fileId}`)).toBe(fileId);
    expect(
      extractGoogleDriveFileId(`https://lh3.googleusercontent.com/d/${fileId}=w800`)
    ).toBe(fileId);
    expect(
      extractGoogleDriveFileId(`https://drive.google.com/file/d/${fileId}/view?usp=drivesdk`)
    ).toBe(fileId);
    expect(
      extractGoogleDriveFileId(`https://drive.google.com/thumbnail?id=${fileId}&sz=w600`)
    ).toBe(fileId);

    expect(
      normalizeDriveImageUrl(`https://drive.google.com/file/d/${fileId}/view`, 512)
    ).toBe(`https://lh3.googleusercontent.com/d/${fileId}=w512`);
    expect(normalizeDriveImageUrl('data:image/jpeg;base64,abc123', 512)).toBe(
      'data:image/jpeg;base64,abc123'
    );
    expect(normalizeDriveImageUrl('https://example.com/avatar.png', 512)).toBe(
      'https://example.com/avatar.png'
    );
    expect(isGoogleDriveImageUrl(`https://lh3.googleusercontent.com/d/${fileId}=w800`)).toBe(true);
    expect(isGoogleDriveImageUrl('data:image/png;base64,xyz')).toBe(false);
  });

  it('enables storage only when enabled and Apps Script Web App URL is valid', () => {
    setDriveStorageConfig({
      enabled: false,
      webAppUrl: 'https://script.google.com/macros/s/AKfycb123456/exec',
      folderId: '1AbCdEfGhIjKlMnOpQrStUvWxYz12345',
    });
    expect(isStorageUploadEnabled()).toBe(false);

    setDriveStorageConfig({
      enabled: true,
      webAppUrl: 'https://example.com/not-apps-script',
      folderId: '1AbCdEfGhIjKlMnOpQrStUvWxYz12345',
    });
    expect(isStorageUploadEnabled()).toBe(false);

    setDriveStorageConfig({
      enabled: true,
      webAppUrl: 'https://script.google.com/macros/s/AKfycb123456/exec',
      folderId: '1AbCdEfGhIjKlMnOpQrStUvWxYz12345',
    });
    expect(isStorageUploadEnabled()).toBe(true);

    setDriveStorageConfig(null);
  });

  it('embeds folderId and uploadToken in generated Apps Script code', () => {
    const code = buildAppsScriptCode({
      folderId: 'https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOpQrStUvWxYz12345',
      uploadToken: 'silapa_secret_99',
    });
    expect(code).toContain('DEFAULT_FOLDER_ID: "1AbCdEfGhIjKlMnOpQrStUvWxYz12345"');
    expect(code).toContain('UPLOAD_SECRET: "silapa_secret_99"');
    expect(code).toContain('isFileInsideRootFolder');
    expect(code).toContain("action === 'get_data_url'");
  });

  it('tests connection and deletes assets through the Apps Script bridge', async () => {
    const originalFetch = globalThis.fetch;
    const calls = [];
    globalThis.fetch = vi.fn(async (url, init) => {
      calls.push({ url, init, body: JSON.parse(init.body) });
      if (JSON.parse(init.body).action === 'ping') {
        return {
          ok: true,
          status: 200,
          text: async () =>
            JSON.stringify({
              ok: true,
              folderId: '1AbCdEfGhIjKlMnOpQrStUvWxYz12345',
              folderName: 'Silapa-Images',
            }),
        };
      }
      return {
        ok: true,
        status: 200,
        text: async () => JSON.stringify({ ok: true }),
      };
    });

    try {
      setDriveStorageConfig({
        enabled: true,
        webAppUrl: 'https://script.google.com/macros/s/AKfycbTestBridge/exec',
        folderId: '1AbCdEfGhIjKlMnOpQrStUvWxYz12345',
        uploadToken: 'tok123',
      });

      const pingRes = await testGoogleDriveConnection();
      expect(pingRes).toEqual({
        ok: true,
        folderId: '1AbCdEfGhIjKlMnOpQrStUvWxYz12345',
        folderName: 'Silapa-Images',
        error: '',
      });
      expect(calls[0].init.headers['Content-Type']).toBe('text/plain;charset=utf-8');
      expect(calls[0].body.secret).toBe('tok123');

      const delRes = await deleteStorageAsset('gdrive:1ZyXwVuTsRqPoNmLkJiHgFeDcBa98765');
      expect(delRes).toBe(true);
      expect(calls[1].body).toMatchObject({
        action: 'delete',
        fileId: '1ZyXwVuTsRqPoNmLkJiHgFeDcBa98765',
        folderId: '1AbCdEfGhIjKlMnOpQrStUvWxYz12345',
        secret: 'tok123',
      });
    } finally {
      globalThis.fetch = originalFetch;
      setDriveStorageConfig(null);
    }
  });

  it('never reads uploadToken from localStorage cache', () => {
    const prevStorage = globalThis.localStorage;
    const store = {
      silapa_settings: JSON.stringify({
        driveStorage: {
          enabled: true,
          webAppUrl: 'https://script.google.com/macros/s/AKfycbCached/exec',
          folderId: '1AbCdEfGhIjKlMnOpQrStUvWxYz12345',
          uploadToken: 'SHOULD_NOT_LOAD_FROM_LS',
          folderName: 'Silapa-Images',
        },
      }),
    };
    globalThis.localStorage = {
      getItem: (k) => (k in store ? store[k] : null),
      setItem: (k, v) => {
        store[k] = String(v);
      },
      removeItem: (k) => {
        delete store[k];
      },
    };
    try {
      setDriveStorageConfig(null);
      const cfg = getDriveStorageConfig();
      expect(cfg.enabled).toBe(true);
      expect(cfg.folderId).toBe('1AbCdEfGhIjKlMnOpQrStUvWxYz12345');
      expect(cfg.folderName).toBe('Silapa-Images');
      expect(cfg.uploadToken).toBe('');
    } finally {
      globalThis.localStorage = prevStorage;
      setDriveStorageConfig(null);
    }
  });

  it('serializes Firestore Timestamp-like values for JSON backup', () => {
    const ts = { toDate: () => new Date('2026-12-20T12:00:00.000Z') };
    const serialized = serializeFirestoreValue({
      title: 'Silapa 74',
      updatedAt: ts,
      items: [{ createdAt: ts, count: 3, fn: () => 'ignored' }],
    });
    expect(serialized).toEqual({
      title: 'Silapa 74',
      updatedAt: '2026-12-20T12:00:00.000Z',
      items: [{ createdAt: '2026-12-20T12:00:00.000Z', count: 3 }],
    });
  });
});

describe('User grouping by role and network', () => {
  const sampleUsers = [
    { uid: 'u1', displayName: 'ครู ก', role: 'school_admin', status: 'active', network: '10 กุดชุม', schoolName: 'รร.ก' },
    { uid: 'u2', displayName: 'ครู ข', role: 'school_admin', status: 'pending', network: '3 วารีราชเดช', schoolName: 'รร.ข' },
    { uid: 'u3', displayName: 'ครู ค', role: 'school_admin', status: 'active', network: '3 วารีราชเดช', schoolName: 'รร.ค' },
    { uid: 'u4', displayName: 'แอดมินเขต', role: 'district_admin', status: 'active' },
    { uid: 'u5', displayName: 'แอดมินเครือข่าย+ครู', roles: ['network_admin', 'school_admin'], status: 'active', network: '1 ไตรมิตรสัมพันธ์' },
    { uid: 'u6', displayName: 'แอดมินสูงสุด', role: 'super_admin', status: 'active' },
    { uid: 'u7', displayName: 'กรรมการเครือข่าย 5', role: 'scorer', assignedStage: 'network', status: 'active', network: '5 คำเขื่อนแก้ว' },
    { uid: 'u8', displayName: 'กรรมการเขต', role: 'scorer', assignedStage: 'district', status: 'active' },
    { uid: 'u9', displayName: 'กรรมการเครือข่าย 2', role: 'scorer', assignedStage: 'network', status: 'active', network: '2 ยศบดินทร์' },
  ];

  it('orders groups by role hierarchy and deduplicates multi-role users in all-roles view', () => {
    const groups = groupUsersByRole(sampleUsers, { filterRole: 'all', includeEmpty: false });
    expect(groups.map((g) => g.role)).toEqual([
      'super_admin',
      'district_admin',
      'network_admin',
      'school_admin',
      'scorer',
    ]);
    // Multi-role user u5 appears only under network_admin (higher tier than school_admin)
    expect(groups.find((g) => g.role === 'network_admin').users.map((u) => u.uid)).toEqual(['u5']);
    expect(groups.find((g) => g.role === 'school_admin').users.map((u) => u.uid)).not.toContain('u5');
  });

  it('places multi-role user under filtered role when filtering specifically', () => {
    const groups = groupUsersByRole(
      sampleUsers.filter((u) => (u.roles || [u.role]).includes('school_admin')),
      { filterRole: 'school_admin', includeEmpty: false }
    );
    expect(groups).toHaveLength(1);
    expect(groups[0].role).toBe('school_admin');
    expect(groups[0].users.map((u) => u.uid)).toContain('u5');
  });

  it('sub-groups school_admin by numeric network order and puts pending users first', () => {
    const groups = groupUsersByRole(sampleUsers, { filterRole: 'all', includeEmpty: false });
    const schoolGroup = groups.find((g) => g.role === 'school_admin');
    expect(schoolGroup.pendingCount).toBe(1);
    expect(schoolGroup.subGroups.map((s) => s.label)).toEqual([
      'กลุ่มเครือข่าย 3 วารีราชเดช',
      'กลุ่มเครือข่าย 10 กุดชุม',
    ]);
    expect(schoolGroup.subGroups[0].users[0].uid).toBe('u2'); // pending first
  });

  it('sub-groups scorer by district first then networks in numeric order', () => {
    const groups = groupUsersByRole(sampleUsers, { filterRole: 'all', includeEmpty: false });
    const scorerGroup = groups.find((g) => g.role === 'scorer');
    expect(scorerGroup.subGroups.map((s) => s.label)).toEqual([
      'เจ้าหน้าที่บันทึกคะแนนระดับเขตพื้นที่',
      'กลุ่มเครือข่าย 2 ยศบดินทร์',
      'กลุ่มเครือข่าย 5 คำเขื่อนแก้ว',
    ]);
  });

  it('maps school admin statuses (active > pending > suspended) and ignores rejected/non-school roles', () => {
    const schools = [
      { id: '1001', name: 'ร.ร.ก', network: '3 วารีราชเดช' },
      { id: '1002', name: 'ร.ร.ข', network: '3 วารีราชเดช' },
      { id: '1003', name: 'ร.ร.ค', network: '3 วารีราชเดช' },
      { id: '1004', name: 'ร.ร.ง', network: '3 วารีราชเดช' },
      { id: '1005', name: 'ร.ร.จ', network: '3 วารีราชเดช' },
    ];
    const users = [
      { uid: 'a1', schoolId: '1001', roles: ['school_admin'], status: 'pending', displayName: 'ผู้สมัคร 1' },
      { uid: 'a2', schoolId: '1002', roles: ['school_admin'], status: 'pending', displayName: 'ผู้สมัครเก่า' },
      { uid: 'a3', schoolId: '1002', roles: ['school_admin'], status: 'active', displayName: 'แอดมินจริง' },
      { uid: 'a4', schoolId: '1003', roles: ['school_admin'], status: 'suspended', displayName: 'ถูกระงับ' },
      { uid: 'a5', schoolId: '1004', roles: ['school_admin'], status: 'rejected', displayName: 'ถูกปฏิเสธ' },
      { uid: 'a6', schoolId: '1005', roles: ['scorer'], status: 'active', displayName: 'กรรมการ' },
    ];
    const statusMap = buildSchoolAdminStatusMap({ schools, users });
    expect(statusMap.get('1001')).toMatchObject({ status: 'pending', badgeLabel: 'รออนุมัติ' });
    expect(statusMap.get('1002')).toMatchObject({ status: 'active', badgeLabel: 'มีแอดมินแล้ว', user: { uid: 'a3' } });
    expect(statusMap.get('1003')).toMatchObject({ status: 'suspended', badgeLabel: 'ถูกระงับ' });
    expect(statusMap.has('1004')).toBe(false);
    expect(statusMap.has('1005')).toBe(false);
  });
});

describe('Safe test-data reset & lazy certificate fonts', () => {
  it('never includes master, auth, template, or settings collections in TEST_DATA_RESET_COLLECTIONS', () => {
    const protectedCols = [
      'schools',
      'competitions',
      'networkGroups',
      'users',
      'authProfiles',
      'certTemplates',
      'certStaffRoster',
      'settings',
      ...PRESERVED_MASTER_COLLECTIONS,
    ];
    protectedCols.forEach((col) => {
      expect(TEST_DATA_RESET_COLLECTIONS).not.toContain(col);
    });
    expect(TEST_DATA_RESET_COLLECTIONS).toContain('networkRegistrations');
    expect(TEST_DATA_RESET_COLLECTIONS).toContain('participants');
    expect(TEST_DATA_RESET_COLLECTIONS).toContain('results');
  });

  it('injects decorative certificate Google Fonts link idempotently', () => {
    const prevDocument = globalThis.document;
    const appended = [];
    const byId = new Map();
    globalThis.document = {
      head: {
        appendChild: (el) => {
          appended.push(el);
          if (el.id) byId.set(el.id, el);
        },
      },
      getElementById: (id) => byId.get(id) || null,
      createElement: () => ({ id: '', rel: '', href: '' }),
    };

    try {
      expect(ensureCertificateFontsLoaded()).toBe(true);
      expect(ensureCertificateFontsLoaded()).toBe(false);
      expect(appended).toHaveLength(1);
      expect(appended[0].rel).toBe('stylesheet');
      expect(appended[0].href).toBe(CERT_DECORATIVE_FONTS_URL);
    } finally {
      globalThis.document = prevDocument;
    }
  });

  it('matches only the target network keys in filterNetworkScopedKeys', () => {
    const items = {
      'network__1 ไตรมิตรสัมพันธ์__comp1': { confirmed: true },
      'network__1 ไตรมิตรสัมพันธ์__comp2': { published: true },
      'network__10 กุดชุม__comp1': { confirmed: true },
      'network__2 ยศบดินทร์__comp1': { confirmed: true },
      'district__comp1': { confirmed: true },
    };
    expect(filterNetworkScopedKeys(items, '1 ไตรมิตรสัมพันธ์')).toEqual([
      'network__1 ไตรมิตรสัมพันธ์__comp1',
      'network__1 ไตรมิตรสัมพันธ์__comp2',
    ]);
    expect(filterNetworkScopedKeys(items, '10 กุดชุม')).toEqual([
      'network__10 กุดชุม__comp1',
    ]);
    expect(filterNetworkScopedKeys(items, '')).toEqual([]);
  });
});

describe('Direct offline representative entry', () => {
  const baseComp = { id: 'comp-1', name: 'คัดลายมือ', level: 'ป.1-3' };
  const baseSchool = { id: 'sch-1', name: 'โรงเรียนบ้านทดสอบ', network: '3 วารีราชเดช' };
  const baseStudents = [{ name: 'เด็กหญิงใจดี เรียนเก่ง' }];

  it('accepts valid entry with blank score (defaults to 80) and explicit score', () => {
    expect(
      validateDirectOfflineRep({
        network: '3 วารีราชเดช',
        competition: baseComp,
        school: baseSchool,
        students: baseStudents,
        scoreInput: '',
      })
    ).toEqual({ ok: true, numericScore: 80, scoreIsDefault: true });

    expect(
      validateDirectOfflineRep({
        network: '3 วารีราชเดช',
        competition: baseComp,
        school: baseSchool,
        students: baseStudents,
        scoreInput: '92.5',
      })
    ).toEqual({ ok: true, numericScore: 92.5, scoreIsDefault: false });
  });

  it('rejects invalid scores, missing students, duplicates, and already-transferred competitions', () => {
    expect(
      validateDirectOfflineRep({
        network: '3 วารีราชเดช',
        competition: baseComp,
        school: baseSchool,
        students: [{ name: '   ' }],
      }).ok
    ).toBe(false);

    expect(
      validateDirectOfflineRep({
        network: '3 วารีราชเดช',
        competition: baseComp,
        school: baseSchool,
        students: baseStudents,
        scoreInput: '105',
      }).ok
    ).toBe(false);

    expect(
      validateDirectOfflineRep({
        network: '3 วารีราชเดช',
        competition: baseComp,
        school: baseSchool,
        students: baseStudents,
        existingResults: [
          { network: '3 วารีราชเดช', competitionId: 'comp-1', isTransferredToDistrict: true },
        ],
      }).ok
    ).toBe(false);

    expect(
      validateDirectOfflineRep({
        network: '3 วารีราชเดช',
        competition: baseComp,
        school: baseSchool,
        students: baseStudents,
        existingRegs: [
          {
            network: '3 วารีราชเดช',
            competitionId: 'comp-1',
            schoolId: 'sch-1',
            schoolName: 'โรงเรียนบ้านทดสอบ',
            status: 'approved',
          },
        ],
      }).ok
    ).toBe(false);
  });

  it('classifies competition offline representative status accurately', () => {
    expect(getCompetitionOfflineRepStatus('c1', '3 วารีราชเดช', [])).toBe('available');
    expect(
      getCompetitionOfflineRepStatus('c1', '3 วารีราชเดช', [
        { network: '3 วารีราชเดช', competitionId: 'c1', rank: 2, isSelectedForDistrict: false },
      ])
    ).toBe('has_scores');
    expect(
      getCompetitionOfflineRepStatus('c1', '3 วารีราชเดช', [
        { network: '3 วารีราชเดช', competitionId: 'c1', rank: 1, isSelectedForDistrict: true },
      ])
    ).toBe('ready');
    expect(
      getCompetitionOfflineRepStatus('c1', '3 วารีราชเดช', [
        { network: '3 วารีราชเดช', competitionId: 'c1', rank: 1, isTransferredToDistrict: true },
      ])
    ).toBe('transferred');
  });
});

describe('Network admin coverage roster & meeting credential handouts', () => {
  it('generates readable passwords with uppercase, lowercase, digits, and no ambiguous chars', () => {
    for (let i = 0; i < 20; i += 1) {
      const pw = generateReadablePassword(8);
      expect(pw).toHaveLength(8);
      expect(pw).toMatch(/[A-Z]/);
      expect(pw).toMatch(/[a-z]/);
      expect(pw).toMatch(/[2-9]/);
      expect(pw).not.toMatch(/[0Oo1Il]/);
    }
    expect(generateReadablePassword(12)).toHaveLength(12);
  });

  it('builds padded unique network loginIds and handles collisions cleanly', () => {
    expect(buildUniqueNetworkLoginId('3 วารีราชเดช', [])).toBe('net03');
    expect(buildUniqueNetworkLoginId('14 ม่วงบึงแก', ['net03'])).toBe('net14');
    expect(buildUniqueNetworkLoginId('3 วารีราชเดช', ['NET03', 'net03_2@silapa.go.th'])).toBe('net03_3');
  });

  it('builds sorted 1->N coverage rows, counts schools, and ignores rejected admins', () => {
    const rows = buildNetworkCoverageRows({
      networkGroups: ['14 ม่วงบึงแก', '3 วารีราชเดช', '1 ไตรมิตรสัมพันธ์'],
      schools: [
        { id: 's1', name: 'รร.1', network: '3 วารีราชเดช' },
        { id: 's2', name: 'รร.2', network: '3 วารีราชเดช' },
        { id: 's3', name: 'รร.3', network: '1 ไตรมิตรสัมพันธ์' },
      ],
      allUsers: [
        { uid: 'u1', displayName: 'แอดมินวารี', roles: ['network_admin'], network: '3 วารีราชเดช', status: 'active' },
        { uid: 'u2', displayName: 'ถูกปฏิเสธ', roles: ['network_admin'], network: '1 ไตรมิตรสัมพันธ์', status: 'rejected' },
        { uid: 'u3', displayName: 'รร.บ้านทดสอบ', roles: ['school_admin'], network: '14 ม่วงบึงแก', status: 'active' },
      ],
    });
    expect(rows.map((r) => r.netName)).toEqual(['1 ไตรมิตรสัมพันธ์', '3 วารีราชเดช', '14 ม่วงบึงแก']);
    expect(rows[0].hasAdmin).toBe(false);
    expect(rows[0].schoolCount).toBe(1);
    expect(rows[1].hasAdmin).toBe(true);
    expect(rows[1].schoolCount).toBe(2);
    expect(rows[2].hasAdmin).toBe(false);
  });

  it('builds escaped printable HTML for both slips and table modes', () => {
    const rows = buildNetworkCoverageRows({
      networkGroups: ['3 วารีราชเดช', '1 ไตรมิตรสัมพันธ์'],
      schools: [],
      allUsers: [
        {
          uid: 'u1',
          displayName: '<script>alert(1)</script> สมชาย',
          loginId: 'net03',
          roles: ['network_admin'],
          network: '3 วารีราชเดช',
          status: 'active',
        },
      ],
    });

    const slipsHtml = buildPrintableNetworkCredsHtml({
      rows,
      generatedPasswords: { u1: 'AbCd2345' },
      mode: 'slips',
    });
    expect(slipsHtml).toContain('AbCd2345');
    expect(slipsHtml).toContain('net03');
    expect(slipsHtml).toContain('ยังไม่ได้สร้างบัญชี');
    expect(slipsHtml).not.toContain('<script>alert(1)</script>');
    expect(slipsHtml).toContain('&lt;script&gt;');

    const tableHtml = buildPrintableNetworkCredsHtml({
      rows,
      generatedPasswords: {},
      mode: 'table',
    });
    expect(tableHtml).toContain('ลงชื่อรับเอกสาร');
    expect(tableHtml).toContain('ใช้รหัสผ่านเดิมที่ตั้งไว้');

    const bodyHtml = buildPrintableNetworkCredsBodyHtml({
      rows,
      generatedPasswords: { u1: 'AbCd2345' },
      mode: 'slips',
    });
    expect(bodyHtml).toContain('net-creds-print-root');
    expect(bodyHtml).toContain('AbCd2345');

    expect(
      extractVaultPasswordMap({
        u1: { password: 'AbCd2345', loginId: 'net03' },
        u2: 'EfGh6789',
        u3: { password: '   ' },
        u4: null,
      })
    ).toEqual({
      u1: 'AbCd2345',
      u2: 'EfGh6789',
    });
  });
});

describe('Certificate Approval Permissions & Scope Isolation', () => {
  it('authorizes only admins for their own scope and rejects scorers and school admins', () => {
    const scorer = { user: { network: '3 วารีราชเดช' }, roleMeta: { tier: 1 } };
    const schoolAdmin = { user: { network: '3 วารีราชเดช', schoolId: '1035430010' }, roleMeta: { tier: 1 } };
    const netAdmin = { user: { network: '3 วารีราชเดช' }, roleMeta: { tier: 2 } };
    const districtAdmin = { user: {}, roleMeta: { tier: 3 } };
    const superAdmin = { user: {}, roleMeta: { tier: 4 } };

    expect(canAdminApproveCertScope({ ...scorer, stage: 'network', network: '3 วารีราชเดช' })).toBe(false);
    expect(canAdminApproveCertScope({ ...scorer, stage: 'district' })).toBe(false);
    expect(canAdminApproveCertScope({ ...schoolAdmin, stage: 'network', network: '3 วารีราชเดช' })).toBe(false);

    expect(canAdminApproveCertScope({ ...netAdmin, stage: 'network', network: '3 วารีราชเดช' })).toBe(true);
    expect(canAdminApproveCertScope({ ...netAdmin, stage: 'network', network: '1 ไตรมิตรสัมพันธ์' })).toBe(false);
    expect(canAdminApproveCertScope({ ...netAdmin, stage: 'district' })).toBe(false);
    expect(canAdminApproveCertScope({ user: { network: '' }, roleMeta: { tier: 2 }, stage: 'network', network: '3 วารีราชเดช' })).toBe(false);

    expect(canAdminApproveCertScope({ ...districtAdmin, stage: 'district' })).toBe(true);
    expect(canAdminApproveCertScope({ ...districtAdmin, stage: 'network', network: '3 วารีราชเดช' })).toBe(true);
    expect(canAdminApproveCertScope({ ...superAdmin, stage: 'district' })).toBe(true);
    expect(canAdminApproveCertScope({ ...superAdmin, stage: 'network', network: '1 ไตรมิตรสัมพันธ์' })).toBe(true);
  });

  it('requires official publication before approving competition certificates', () => {
    const superAdmin = { user: {}, roleMeta: { tier: 4 } };
    const netAdmin = { user: { network: '3 วารีราชเดช' }, roleMeta: { tier: 2 } };

    expect(canApproveCompetitionCerts({ ...superAdmin, stage: 'district', published: false })).toBe(false);
    expect(canApproveCompetitionCerts({ ...superAdmin, stage: 'district', published: true })).toBe(true);
    expect(canApproveCompetitionCerts({ ...netAdmin, stage: 'network', network: '3 วารีราชเดช', published: false })).toBe(false);
    expect(canApproveCompetitionCerts({ ...netAdmin, stage: 'network', network: '3 วารีราชเดช', published: true })).toBe(true);
    expect(canApproveCompetitionCerts({ ...netAdmin, stage: 'network', network: '1 ไตรมิตรสัมพันธ์', published: true })).toBe(false);
  });

  it('filters competition approval recipients to students and teachers only', () => {
    const mixed = [
      { recipientKey: 's1', role: 'student', recipientName: 'ด.ช.เอ' },
      { recipientKey: 't1', role: 'teacher', recipientName: 'ครูบี' },
      { recipientKey: 'j1', role: 'judge', recipientName: 'กรรมการซี' },
      { recipientKey: 'f1', role: 'staff', recipientName: 'คณะทำงานดี' },
      null,
    ];
    const filtered = filterCompetitionApprovalRecipients(mixed);
    expect(filtered.map((r) => r.recipientKey)).toEqual(['s1', 't1']);
  });

  it('strictly isolates approved committees by stage and non-empty network name', () => {
    const approvedNet3 = { id: 'c1', stage: 'network', network: '3 วารีราชเดช', status: 'approved' };
    const approvedNetBlank = { id: 'c2', stage: 'network', network: '', status: 'approved' };
    const pendingNet3 = { id: 'c3', stage: 'network', network: '3 วารีราชเดช', status: 'pending' };
    const approvedDistrict = { id: 'c4', stage: 'district', status: 'approved' };
    const approvedLegacyDistrict = { id: 'c5', status: 'approved' };

    expect(isCommitteeCertInScope(approvedNet3, 'network', '3 วารีราชเดช')).toBe(true);
    expect(isCommitteeCertInScope(approvedNet3, 'network', '1 ไตรมิตรสัมพันธ์')).toBe(false);
    expect(isCommitteeCertInScope(approvedNet3, 'district', '')).toBe(false);
    expect(isCommitteeCertInScope(approvedNetBlank, 'network', '3 วารีราชเดช')).toBe(false);
    expect(isCommitteeCertInScope(approvedNet3, 'network', '')).toBe(false);
    expect(isCommitteeCertInScope(pendingNet3, 'network', '3 วารีราชเดช')).toBe(false);
    expect(isCommitteeCertInScope(approvedDistrict, 'district', '')).toBe(true);
    expect(isCommitteeCertInScope(approvedDistrict, 'network', '3 วารีราชเดช')).toBe(false);
    expect(isCommitteeCertInScope(approvedLegacyDistrict, 'district', '')).toBe(true);
  });
});
