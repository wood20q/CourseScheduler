import { describe, it, expect } from 'vitest';
import {
  evaluateDegreeAudit,
  getCatalogProgramEligibility,
  getNeededCourseCodesByProgram,
  getNeededCourseCodesForAudit,
  buildCourseBadgeAttribution
} from '../utils/degreeAudit';
import { getProgramMeta, formatBadgeAriaLabel } from '../utils/badgeMeta';
import { createEmptySchedule } from '../utils/scheduleMigration';

const SAMPLE_CATALOG = [
  { code: 'CS120', name: 'Intro to Python', credits: 1, attributes: ['QR'] },
  { code: 'CS220', name: 'Data Structures', credits: 1, attributes: [] },
  { code: 'CS240', name: 'Cybersecurity', credits: 1, attributes: [] },
  { code: 'CS310', name: 'Databases', credits: 1, attributes: [] },
  { code: 'CS320', name: 'Comp Org', credits: 1, attributes: [] },
  { code: 'CS350', name: 'Software Eng', credits: 1, attributes: ['WR'] },
  { code: 'CS370', name: 'Machine Learning', credits: 1, attributes: [] },
  { code: 'MATH101', name: 'Calculus I', credits: 1, attributes: ['QR'] },
  { code: 'MATH215', name: 'Linear Algebra', credits: 1, attributes: ['QR'] },
  { code: 'MATH230', name: 'Discrete Math', credits: 1, attributes: ['QR'] },
  { code: 'ENG200', name: 'Creative Writing', credits: 0.5, attributes: ['HUM', 'WR'] },
  { code: 'ART110', name: 'Digital Photography', credits: 0.25, attributes: ['HUM'] },
  { code: 'MUS105', name: 'Music Appreciation', credits: 0.25, attributes: ['HUM'] },
  { code: 'PHIL101', name: 'Intro to Philosophy', credits: 0.5, attributes: ['HUM'] },
  { code: 'BIO105', name: 'Intro to Biology', credits: 1, attributes: ['NS'] },
  { code: 'CHEM110', name: 'General Chemistry', credits: 1, attributes: ['NS'] },
  { code: 'PSY101', name: 'General Psychology', credits: 0.5, attributes: ['SS'] },
  { code: 'ECO201', name: 'Microeconomics', credits: 0.5, attributes: ['SS'] },
  { code: 'SOC101', name: 'Intro to Sociology', credits: 0.5, attributes: ['SS'] },
  { code: 'COMM101', name: 'Public Speaking', credits: 0.5, attributes: ['WR'] }
];

const GENED_PROGRAM = {
  id: 'gened-core',
  name: 'General Education',
  type: 'gened',
  totalCreditsMin: 4,
  groups: [
    { id: 'gened-hum', name: 'Humanities & Arts', type: 'filter_credits', attributes: ['HUM'], minCredits: 1.5 },
    { id: 'gened-ns', name: 'Natural Science', type: 'filter_credits', attributes: ['NS'], minCredits: 2.0 },
    { id: 'gened-qr', name: 'Quantitative Reasoning', type: 'filter_credits', attributes: ['QR'], minCredits: 1.0 }
  ]
};

const CS_MINOR = {
  id: 'cs-minor',
  name: 'Computer Science Minor',
  type: 'minor',
  groups: [
    { id: 'cs-minor-core', name: 'Core', type: 'all_of', courses: ['CS120', 'CS220'] },
    { id: 'cs-minor-electives', name: 'Electives', type: 'filter_credits', departments: ['CS'], minLevel: 200, minCredits: 2.0 }
  ]
};

const DS_MAJOR = {
  id: 'ds-major',
  name: 'Data Science',
  type: 'major',
  groups: [
    { id: 'ds-foundations', name: 'Foundations', type: 'all_of', courses: ['CS120', 'CS220', ['CS310', 'CS370']] },
    { id: 'ds-domain', name: 'Domain Applications', type: 'pick_from', courses: ['ECO201', 'PSY101', 'SOC101', 'BIO105'], minCredits: 1.5 },
    { id: 'ds-courses', name: 'Pick Two', type: 'pick_from', courses: ['MATH101', 'MATH215', 'MATH230'], minCourses: 2 }
  ]
};

describe('Degree Audit Evaluation Engine (Ticket #48)', () => {
  it('evaluates all_of (including inline OR), pick_from (minCourses & minCredits), filter_credits, and total_credits', () => {
    const schedule = createEmptySchedule();
    schedule.degreePrograms = ['ds-major'];
    schedule.years[0][0] = [
      { code: 'CS120', name: 'Intro to Python', credits: 1 },
      { code: 'CS220', name: 'Data Structures', credits: 1 },
      { code: 'CS370', name: 'Machine Learning', credits: 1 }
    ];
    schedule.years[0][1] = [
      { code: 'BIO105', name: 'Intro to Biology', credits: 1 },
      { code: 'PSY101', name: 'General Psychology', credits: 0.5 },
      { code: 'MATH101', name: 'Calculus I', credits: 1 },
      { code: 'MATH215', name: 'Linear Algebra', credits: 1 }
    ];

    const audit = evaluateDegreeAudit({
      schedule,
      programsCatalog: [GENED_PROGRAM, CS_MINOR, DS_MAJOR],
      catalogCourses: SAMPLE_CATALOG
    });

    expect(audit.totalCredits).toBe(6.5);
    expect(audit.graduationReady).toBe(true);
    expect(audit.overallStatus).toBe('Graduation Ready');
    expect(audit.programs).toHaveLength(1);
    expect(audit.programs[0].status).toBe('satisfied');
    expect(audit.programs[0].groups.every(g => g.status === 'satisfied')).toBe(true);
  });

  it('sums fractional credits (0.25, 0.5) accurately without IEEE-754 drift', () => {
    const schedule = createEmptySchedule();
    schedule.degreePrograms = ['gened-core'];
    schedule.years[0][0] = [
      { code: 'ART110', name: 'Digital Photography', credits: 0.25 },
      { code: 'MUS105', name: 'Music Appreciation', credits: 0.25 },
      { code: 'ENG200', name: 'Creative Writing', credits: 0.5 },
      { code: 'PHIL101', name: 'Intro to Philosophy', credits: 0.5 }
    ];

    const audit = evaluateDegreeAudit({
      schedule,
      programsCatalog: [GENED_PROGRAM],
      catalogCourses: SAMPLE_CATALOG
    });

    const humGroup = audit.programs[0].groups.find(g => g.id === 'gened-hum');
    expect(humGroup.earnedCredits).toBe(1.5);
    expect(humGroup.status).toBe('satisfied');
  });

  it('disallows intra-program double-counting using deterministic all_of -> pick_from -> filter_credits order', () => {
    const schedule = createEmptySchedule();
    schedule.degreePrograms = ['cs-minor'];
    // CS220 is consumed by cs-minor-core (all_of), so it CANNOT also count toward cs-minor-electives (filter_credits CS >= 200)
    schedule.years[0][0] = [
      { code: 'CS120', name: 'Intro to Python', credits: 1 },
      { code: 'CS220', name: 'Data Structures', credits: 1 },
      { code: 'CS240', name: 'Cybersecurity', credits: 1 }
    ];

    const audit = evaluateDegreeAudit({
      schedule,
      programsCatalog: [CS_MINOR],
      catalogCourses: SAMPLE_CATALOG
    });

    const electives = audit.programs[0].groups.find(g => g.id === 'cs-minor-electives');
    expect(electives.earnedCredits).toBe(1);
    expect(electives.status).toBe('remaining');
  });

  it('allows overlap between gened and major/minor programs by default', () => {
    const schedule = createEmptySchedule();
    schedule.degreePrograms = ['gened-core', 'cs-minor'];
    schedule.years[0][0] = [
      { code: 'CS120', name: 'Intro to Python', credits: 1 },
      { code: 'CS220', name: 'Data Structures', credits: 1 },
      { code: 'CS240', name: 'Cybersecurity', credits: 1 },
      { code: 'CS310', name: 'Databases', credits: 1 }
    ];

    const audit = evaluateDegreeAudit({
      schedule,
      programsCatalog: [GENED_PROGRAM, CS_MINOR],
      catalogCourses: SAMPLE_CATALOG
    });

    const qrGroup = audit.programs[0].groups.find(g => g.id === 'gened-qr');
    expect(qrGroup.status).toBe('satisfied');
    expect(audit.programs[1].status).toBe('satisfied');
  });

  it('resolves Course Equivalency on Transfer Courses and counts unarticulated Transfer Courses toward total_credits', () => {
    const schedule = createEmptySchedule();
    schedule.degreePrograms = ['gened-core'];
    schedule.transferCourses = [
      { code: 'AP-BIO', name: 'AP Biology', credits: 1, isTransfer: true, satisfiesCourse: 'BIO105' },
      { code: 'ELEC-99', name: 'Transfer Elective', credits: 2, isTransfer: true, satisfiesCourse: null }
    ];
    schedule.years[0][0] = [
      { code: 'CHEM110', name: 'General Chemistry', credits: 1 }
    ];

    const audit = evaluateDegreeAudit({
      schedule,
      programsCatalog: [GENED_PROGRAM],
      catalogCourses: SAMPLE_CATALOG
    });

    expect(audit.totalCredits).toBe(4);
    const nsGroup = audit.programs[0].groups.find(g => g.id === 'gened-ns');
    expect(nsGroup.earnedCredits).toBe(2);
    expect(nsGroup.status).toBe('satisfied');
  });

  it('still counts scheduled courses that have Unsatisfied Requirement Flags or Requirement Waivers', () => {
    const schedule = createEmptySchedule();
    schedule.degreePrograms = ['cs-minor'];
    // CS220 scheduled without CS120 (Unsatisfied Requirement Flag) + CS240 + CS310
    schedule.years[0][0] = [
      { code: 'CS220', name: 'Data Structures', credits: 1, isWaived: false },
      { code: 'CS240', name: 'Cybersecurity', credits: 1 },
      { code: 'CS310', name: 'Databases', credits: 1 }
    ];

    const audit = evaluateDegreeAudit({
      schedule,
      programsCatalog: [CS_MINOR],
      catalogCourses: SAMPLE_CATALOG
    });

    const electives = audit.programs[0].groups.find(g => g.id === 'cs-minor-electives');
    expect(electives.status).toBe('satisfied');
  });

  it('supports Degree Requirement Override Waive (group and all_of slot) and Substitute', () => {
    const schedule = createEmptySchedule();
    schedule.degreePrograms = ['cs-minor'];
    schedule.transferCourses = [
      { code: 'ELEC-200', name: 'Transfer Algorithms', credits: 1, isTransfer: true, satisfiesCourse: null }
    ];
    schedule.years[0][0] = [
      { code: 'CS120', name: 'Intro to Python', credits: 1 },
      { code: 'CS240', name: 'Cybersecurity', credits: 1 }
    ];
    schedule.degreeOverrides = [
      { id: 'ov-1', programId: 'cs-minor', groupId: 'cs-minor-core', action: 'waive', targetCode: 'CS220', note: 'Advisor approved' },
      { id: 'ov-2', programId: 'cs-minor', groupId: 'cs-minor-electives', action: 'substitute', sourceCode: 'ELEC-200', note: 'Transfer sub' }
    ];

    const audit = evaluateDegreeAudit({
      schedule,
      programsCatalog: [CS_MINOR],
      catalogCourses: SAMPLE_CATALOG
    });

    const core = audit.programs[0].groups.find(g => g.id === 'cs-minor-core');
    expect(core.status).toBe('satisfied');
    expect(core.isWaived).toBe(true);

    const electives = audit.programs[0].groups.find(g => g.id === 'cs-minor-electives');
    expect(electives.status).toBe('satisfied');
    expect(electives.earnedCredits).toBe(2);
  });

  it('requires >= 1 satisfied major, all gened/minors satisfied, totalCreditsMin met, and no unknown program IDs for Graduation Ready', () => {
    const schedule = createEmptySchedule();
    schedule.degreePrograms = ['gened-core', 'cs-minor']; // no major selected
    schedule.years[0][0] = [
      { code: 'CS120', name: 'Intro to Python', credits: 1 },
      { code: 'CS220', name: 'Data Structures', credits: 1 },
      { code: 'CS240', name: 'Cybersecurity', credits: 1 },
      { code: 'CS310', name: 'Databases', credits: 1 }
    ];

    const auditNoMajor = evaluateDegreeAudit({
      schedule,
      programsCatalog: [GENED_PROGRAM, CS_MINOR, DS_MAJOR],
      catalogCourses: SAMPLE_CATALOG
    });
    expect(auditNoMajor.graduationReady).toBe(false);
    expect(auditNoMajor.overallStatus).toBe('Remaining');

    // Unknown program ID blocks Graduation Ready
    schedule.degreePrograms = ['ds-major', 'unknown-prog'];
    schedule.years[0][1] = [
      { code: 'CS370', name: 'ML', credits: 1 },
      { code: 'BIO105', name: 'Bio', credits: 1 },
      { code: 'PSY101', name: 'Psy', credits: 0.5 },
      { code: 'MATH101', name: 'Calc', credits: 1 },
      { code: 'MATH215', name: 'Linear', credits: 1 }
    ];
    const auditUnknown = evaluateDegreeAudit({
      schedule,
      programsCatalog: [GENED_PROGRAM, CS_MINOR, DS_MAJOR],
      catalogCourses: SAMPLE_CATALOG
    });
    expect(auditUnknown.unknownProgramIds).toEqual(['unknown-prog']);
    expect(auditUnknown.graduationReady).toBe(false);
  });
});

describe('Static Catalog Eligibility (Ticket #63)', () => {
  const TOTAL_CREDITS_PROGRAM = {
    id: 'ds-major',
    name: 'Data Science',
    type: 'major',
    totalCreditsMin: 120,
    groups: [
      { id: 'ds-foundations', name: 'Foundations', type: 'all_of', courses: ['CS120', ['CS310', 'CS370']] },
      { id: 'ds-domain', name: 'Domain Applications', type: 'pick_from', courses: ['ECO201', 'PSY101', 'ART110'], minCourseCredits: 0.5, minCredits: 1.5 },
      { id: 'ds-total', name: 'Overall Credits', type: 'total_credits', minCredits: 120 }
    ]
  };

  it('matches all_of, pick_from (respecting minCourseCredits), and filter_credits while excluding total_credits and totalCreditsMin', () => {
    const map = getCatalogProgramEligibility(
      ['ds-major', 'gened-core'],
      [GENED_PROGRAM, CS_MINOR, TOTAL_CREDITS_PROGRAM],
      SAMPLE_CATALOG
    );

    // CS120 matches ds-major (all_of) and gened-core (filter_credits QR), in selected program order
    const cs120Badges = map.get('CS120');
    expect(cs120Badges).toHaveLength(2);
    expect(cs120Badges.map((b) => b.programId)).toEqual(['ds-major', 'gened-core']);
    expect(cs120Badges[0].meta.shortName).toBe('Data Sci');
    expect(cs120Badges[0].groups).toEqual([
      { groupId: 'ds-foundations', groupName: 'Foundations', groupType: 'all_of' }
    ]);
    expect(cs120Badges[1].meta.shortName).toBe('GenEd');
    expect(cs120Badges[1].groups).toEqual([
      { groupId: 'gened-qr', groupName: 'Quantitative Reasoning', groupType: 'filter_credits' }
    ]);

    // Inline OR options in all_of both match
    expect(map.get('CS310').map((b) => b.programId)).toEqual(['ds-major']);
    expect(map.get('CS370').map((b) => b.programId)).toEqual(['ds-major']);

    // pick_from respects minCourseCredits: ECO201 (0.5cr) matches, ART110 (0.25cr) does NOT match ds-major
    expect(map.get('ECO201').map((b) => b.programId)).toEqual(['ds-major']);
    expect(map.get('ART110').map((b) => b.programId)).toEqual(['gened-core']);

    // Course matching only total_credits (COMM101 has WR only, not HUM/NS/QR, not in ds-major) has no entry
    expect(map.get('COMM101')).toBeUndefined();
  });

  it('preserves selected program order, group display order, and safely ignores unknown or unloaded program IDs', () => {
    const customMajor = {
      id: 'physics-major',
      name: 'Physics Major',
      type: 'major',
      groups: [
        { id: 'phys-first', name: 'Intro Physics', type: 'all_of', courses: ['CS120'] },
        { id: 'phys-second', name: 'Computational Physics', type: 'filter_credits', attributes: ['QR'], minCredits: 1 }
      ]
    };

    const map = getCatalogProgramEligibility(
      ['unloaded-prog', 'physics-major', 'cs-minor', 'cs-minor'],
      [CS_MINOR, customMajor],
      SAMPLE_CATALOG
    );

    const cs120Badges = map.get('CS120');
    expect(cs120Badges.map((b) => b.programId)).toEqual(['physics-major', 'cs-minor']);
    expect(cs120Badges[0].groups.map((g) => g.groupId)).toEqual(['phys-first', 'phys-second']);
    expect(cs120Badges[0].meta.abbr).toBe('PM');
    expect(cs120Badges[0].meta.typeLabel).toBe('Major');

    expect(formatBadgeAriaLabel(cs120Badges[0], 'catalog')).toBe(
      'Eligible for Physics Major (Major): Intro Physics, Computational Physics'
    );
  });

  it('handles empty or unloaded catalogs gracefully and provides fallback metadata', () => {
    expect(getCatalogProgramEligibility(['gened-core'], [], SAMPLE_CATALOG).size).toBe(0);
    expect(getCatalogProgramEligibility(null, [GENED_PROGRAM], SAMPLE_CATALOG).size).toBe(0);
    expect(getProgramMeta(null)).toEqual({
      abbr: 'PRG',
      shortName: 'Program',
      color: '#89b4fa',
      rgb: '137, 180, 250',
      typeLabel: 'Program'
    });
  });
});

describe('Schedule Degree Audit Badge Attribution (Ticket #64)', () => {
  const TOTAL_CREDITS_DS = {
    ...DS_MAJOR,
    groups: [
      ...DS_MAJOR.groups,
      { id: 'ds-total', name: 'Overall Credits', type: 'total_credits', minCredits: 120 }
    ]
  };

  it('attaches coordId to matchedCourses and builds ordered attribution excluding total_credits', () => {
    const schedule = createEmptySchedule();
    schedule.degreePrograms = ['ds-major', 'gened-core'];
    schedule.transferCourses = [
      { code: 'AP-BIO', name: 'AP Biology', credits: 1, isTransfer: true, satisfiesCourse: 'BIO105' },
      { code: 'ELEC-99', name: 'Unarticulated Elective', credits: 1, isTransfer: true, satisfiesCourse: null }
    ];
    schedule.years[0][0] = [
      { code: 'CS120', name: 'Intro to Python', credits: 1 },
      { code: 'COMM101', name: 'Public Speaking', credits: 0.5 }
    ];

    const audit = evaluateDegreeAudit({
      schedule,
      programsCatalog: [GENED_PROGRAM, TOTAL_CREDITS_DS],
      catalogCourses: SAMPLE_CATALOG
    });

    const attrMap = buildCourseBadgeAttribution(audit);

    // transfer-0 (AP-BIO -> BIO105) matches ds-major (pick_from) and gened-core (filter_credits NS) in selected program order
    const transfer0 = attrMap.get('transfer-0');
    expect(transfer0).toBeDefined();
    expect(transfer0.map((b) => b.programId)).toEqual(['ds-major', 'gened-core']);
    expect(transfer0[0].groups).toEqual([
      { groupId: 'ds-domain', groupName: 'Domain Applications', groupType: 'pick_from', isSubstitution: false }
    ]);
    expect(transfer0[1].groups).toEqual([
      { groupId: 'gened-ns', groupName: 'Natural Science', groupType: 'filter_credits', isSubstitution: false }
    ]);

    // transfer-1 (unarticulated ELEC-99) only enters total_credits, so no attribution badge
    expect(attrMap.get('transfer-1')).toBeUndefined();

    // term-0-0-0 (CS120) matches ds-major and gened-core
    expect(attrMap.get('term-0-0-0').map((b) => b.programId)).toEqual(['ds-major', 'gened-core']);

    // term-0-0-1 (COMM101) only matches total_credits -> excluded
    expect(attrMap.get('term-0-0-1')).toBeUndefined();
  });

  it('tracks isSubstitution per group without mutating shared pool entries and produces no badges for waivers', () => {
    const schedule = createEmptySchedule();
    schedule.degreePrograms = ['gened-core', 'cs-minor'];
    schedule.transferCourses = [
      { code: 'ELEC-200', name: 'Transfer Algorithms', credits: 1, isTransfer: true, satisfiesCourse: null }
    ];
    // MATH101 placed first so it naturally satisfies gened-qr (1.0 cr quota) even with a redundant substitute override,
    // AND substitutes for CS220 in cs-minor-core.
    schedule.years[0][0] = [
      { code: 'MATH101', name: 'Calculus I', credits: 1 },
      { code: 'CS120', name: 'Intro to Python', credits: 1 }
    ];
    schedule.degreeOverrides = [
      // Redundant substitute on gened-qr where MATH101 already matches filter_credits naturally -> isSubstitution must be false
      { id: 'ov-nat', programId: 'gened-core', groupId: 'gened-qr', action: 'substitute', sourceCode: 'MATH101', note: 'Redundant' },
      // True substitute on cs-minor-core (all_of) for CS220 using MATH101 -> isSubstitution must be true ONLY in cs-minor-core
      { id: 'ov-sub-allof', programId: 'cs-minor', groupId: 'cs-minor-core', action: 'substitute', targetCode: 'CS220', sourceCode: 'MATH101', note: 'Math sub' },
      // True substitute on cs-minor-electives (filter_credits) using unarticulated ELEC-200 -> isSubstitution true
      { id: 'ov-sub-pool', programId: 'cs-minor', groupId: 'cs-minor-electives', action: 'substitute', sourceCode: 'ELEC-200', note: 'Transfer sub' },
      // Waive gened-ns -> must produce zero course badges
      { id: 'ov-waive', programId: 'gened-core', groupId: 'gened-ns', action: 'waive', note: 'Waived' }
    ];

    const audit = evaluateDegreeAudit({
      schedule,
      programsCatalog: [GENED_PROGRAM, CS_MINOR],
      catalogCourses: SAMPLE_CATALOG
    });

    const attrMap = buildCourseBadgeAttribution(audit);

    // term-0-0-0 (MATH101): natural in gened-qr (isSubstitution: false), substituted in cs-minor-core (isSubstitution: true)
    const mathBadges = attrMap.get('term-0-0-0');
    expect(mathBadges.map((b) => b.programId)).toEqual(['gened-core', 'cs-minor']);
    expect(mathBadges[0].groups).toEqual([
      { groupId: 'gened-qr', groupName: 'Quantitative Reasoning', groupType: 'filter_credits', isSubstitution: false }
    ]);
    expect(mathBadges[1].groups).toEqual([
      { groupId: 'cs-minor-core', groupName: 'Core', groupType: 'all_of', isSubstitution: true }
    ]);

    // transfer-0 (ELEC-200): unarticulated transfer matched ONLY via substitute override in cs-minor-electives
    const elecBadges = attrMap.get('transfer-0');
    expect(elecBadges.map((b) => b.programId)).toEqual(['cs-minor']);
    expect(elecBadges[0].groups).toEqual([
      { groupId: 'cs-minor-electives', groupName: 'Electives', groupType: 'filter_credits', isSubstitution: true }
    ]);

    // Waived gened-ns should not grant badges to anything
    expect(
      Array.from(attrMap.values()).flat().flatMap((b) => b.groups).some((g) => g.groupId === 'gened-ns')
    ).toBe(false);
  });

  it('excludes courses beyond full quotas or blocked by programConsumed / allowDoubleCount === false', () => {
    const STRICT_MINOR = {
      id: 'cs-minor',
      name: 'Computer Science Minor',
      type: 'minor',
      groups: [
        { id: 'cs-minor-pick1', name: 'Pick One', type: 'pick_from', courses: ['CS240', 'CS310'], minCourses: 1, allowDoubleCount: false }
      ]
    };
    const SECOND_MINOR = {
      id: 'math-minor',
      name: 'Mathematics Minor',
      type: 'minor',
      groups: [
        { id: 'math-minor-pick1', name: 'Applied Pick', type: 'pick_from', courses: ['CS240', 'CS320'], minCourses: 1, allowDoubleCount: false }
      ]
    };

    const schedule = createEmptySchedule();
    schedule.degreePrograms = ['cs-minor', 'math-minor'];
    schedule.years[0][0] = [
      { code: 'CS240', name: 'Cybersecurity', credits: 1 },
      { code: 'CS310', name: 'Databases', credits: 1 }
    ];

    const audit = evaluateDegreeAudit({
      schedule,
      programsCatalog: [STRICT_MINOR, SECOND_MINOR],
      catalogCourses: SAMPLE_CATALOG
    });

    const attrMap = buildCourseBadgeAttribution(audit);

    // CS240 (term-0-0-0) satisfies cs-minor, and blocks math-minor via allowDoubleCount === false
    expect(attrMap.get('term-0-0-0').map((b) => b.programId)).toEqual(['cs-minor']);
    // CS310 (term-0-0-1) is beyond cs-minor's minCourses: 1 quota -> zero badges
    expect(attrMap.get('term-0-0-1')).toBeUndefined();
    expect(buildCourseBadgeAttribution(null).size).toBe(0);
  });
});

describe('Per-Program Needed Course Codes (Ticket #65)', () => {
  it('returns Map<programId, Set<string>> reflecting only unmet Requirement Groups per program and unions in getNeededCourseCodesForAudit', () => {
    const schedule = createEmptySchedule();
    schedule.degreePrograms = ['gened-core', 'cs-minor', 'ds-major'];
    // Satisfy gened-qr (MATH101), cs-minor-core CS120 slot, and ds-foundations CS120 slot
    schedule.years[0][0] = [
      { code: 'MATH101', name: 'Calculus I', credits: 1 },
      { code: 'CS120', name: 'Intro to Python', credits: 1 }
    ];
    // Waive cs-minor-core CS220 and cs-minor-electives so cs-minor is completely satisfied
    schedule.degreeOverrides = [
      { id: 'ov-1', programId: 'cs-minor', groupId: 'cs-minor-core', action: 'waive', targetCode: 'CS220' },
      { id: 'ov-2', programId: 'cs-minor', groupId: 'cs-minor-electives', action: 'waive' }
    ];

    const catalogWithPrograms = [
      GENED_PROGRAM,
      CS_MINOR,
      {
        ...DS_MAJOR,
        groups: [
          { id: 'ds-foundations', name: 'Foundations', type: 'all_of', courses: ['CS120', 'CS220', ['CS310', 'CS370']] },
          { id: 'ds-domain', name: 'Domain Applications', type: 'pick_from', courses: ['ECO201', 'ART110'], minCourseCredits: 0.5, minCredits: 0.5 }
        ]
      }
    ];

    const audit = evaluateDegreeAudit({
      schedule,
      programsCatalog: catalogWithPrograms,
      catalogCourses: SAMPLE_CATALOG
    });

    const byProgram = getNeededCourseCodesByProgram(audit, catalogWithPrograms, SAMPLE_CATALOG);
    expect(byProgram instanceof Map).toBe(true);

    // gened-core: gened-qr is satisfied, so CS120/MATH215/MATH230 are NOT needed for gened-core;
    // gened-hum and gened-ns remain unmet
    const genedNeeded = byProgram.get('gened-core');
    expect(genedNeeded.has('BIO105')).toBe(true);
    expect(genedNeeded.has('ENG200')).toBe(true);
    expect(genedNeeded.has('MATH215')).toBe(false);
    expect(genedNeeded.has('CS120')).toBe(false);

    // cs-minor is fully satisfied via CS120 + waivers -> empty Set
    const csMinorNeeded = byProgram.get('cs-minor');
    expect(csMinorNeeded).toBeInstanceOf(Set);
    expect(csMinorNeeded.size).toBe(0);

    // ds-major: CS120 already matched; CS220, CS310, CS370, ECO201 needed; ART110 (0.25cr < 0.5 minCourseCredits) excluded
    const dsNeeded = byProgram.get('ds-major');
    expect(dsNeeded.has('CS120')).toBe(false);
    expect(dsNeeded.has('CS220')).toBe(true);
    expect(dsNeeded.has('CS310')).toBe(true);
    expect(dsNeeded.has('CS370')).toBe(true);
    expect(dsNeeded.has('ECO201')).toBe(true);
    expect(dsNeeded.has('ART110')).toBe(false);

    // Union helper includes all needed codes across programs
    const union = getNeededCourseCodesForAudit(audit, catalogWithPrograms, SAMPLE_CATALOG);
    expect(union.has('BIO105')).toBe(true);
    expect(union.has('CS220')).toBe(true);
    expect(union.has('ECO201')).toBe(true);
    expect(union.has('MATH215')).toBe(false);
  });

  it('returns an empty Map for null or malformed audit results', () => {
    expect(getNeededCourseCodesByProgram(null, [GENED_PROGRAM], SAMPLE_CATALOG).size).toBe(0);
    expect(getNeededCourseCodesByProgram({}, [GENED_PROGRAM], SAMPLE_CATALOG).size).toBe(0);
  });
});
