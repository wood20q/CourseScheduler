import { canonicalizeCode } from './requirementEngine';
import { getProgramMeta } from './badgeMeta';

const GROUP_PRIORITY = {
  all_of: 0,
  pick_from: 1,
  filter_credits: 2,
  total_credits: 3
};

function roundCredits(value) {
  return Math.round((Number(value) || 0) * 1000) / 1000;
}

/**
 * Extracts department prefix and numeric level from a standard Catalog Course code (e.g. "CS220" -> { department: "CS", level: 220 }).
 */
export function parseCourseCodeMetadata(code) {
  const canonical = canonicalizeCode(code);
  const match = /^([A-Z]+)(\d+)/.exec(canonical);
  if (!match) {
    return { department: '', level: null };
  }
  return {
    department: match[1],
    level: Number(match[2])
  };
}

/**
 * Collects all scheduled courses (Transfer Credits Section + 12 Terms) and resolves Course Equivalency metadata.
 */
function buildScheduledCoursePool(schedule, catalogCourses = []) {
  const catalogMap = new Map();
  for (const c of catalogCourses || []) {
    if (c && c.code) {
      catalogMap.set(canonicalizeCode(c.code), c);
    }
  }

  const pool = [];
  let idx = 0;

  const pushEntry = (rawCourse, sourceType, coordId) => {
    if (!rawCourse || !rawCourse.code) return;
    const rawCode = canonicalizeCode(rawCourse.code);
    const equivCode = rawCourse.isTransfer && rawCourse.satisfiesCourse
      ? canonicalizeCode(rawCourse.satisfiesCourse)
      : '';
    const isUnarticulatedTransfer = Boolean(rawCourse.isTransfer && !equivCode);
    const effectiveCode = equivCode || rawCode;
    const catalogEntry = isUnarticulatedTransfer ? null : catalogMap.get(effectiveCode);

    const { department, level } = isUnarticulatedTransfer
      ? { department: '', level: null }
      : parseCourseCodeMetadata(effectiveCode);

    const rawAttrs = catalogEntry?.attributes || (!isUnarticulatedTransfer ? rawCourse.attributes : []) || [];
    const attributes = Array.isArray(rawAttrs)
      ? rawAttrs.map((a) => String(a).trim().toUpperCase()).filter(Boolean)
      : [];

    pool.push({
      key: `${sourceType}:${idx++}:${rawCode}`,
      coordId,
      code: rawCode,
      effectiveCode,
      satisfiesCourse: equivCode || null,
      name: rawCourse.name || rawCourse.title || catalogEntry?.name || rawCode,
      credits: roundCredits(rawCourse.credits ?? catalogEntry?.credits ?? 0),
      attributes,
      department,
      level,
      isTransfer: Boolean(rawCourse.isTransfer),
      isUnarticulatedTransfer
    });
  };

  const transferCourses = schedule?.transferCourses || [];
  for (let cIdx = 0; cIdx < transferCourses.length; cIdx++) {
    pushEntry(transferCourses[cIdx], 'transfer', `transfer-${cIdx}`);
  }
  const years = schedule?.years || [];
  for (let yIdx = 0; yIdx < years.length; yIdx++) {
    const year = years[yIdx] || [];
    for (let tIdx = 0; tIdx < year.length; tIdx++) {
      const term = year[tIdx] || [];
      for (let cIdx = 0; cIdx < term.length; cIdx++) {
        pushEntry(term[cIdx], 'term', `term-${yIdx}-${tIdx}-${cIdx}`);
      }
    }
  }

  return pool;
}

function matchesFilterCriteria(entry, group) {
  if (entry.isUnarticulatedTransfer) return false;
  if (Array.isArray(group.excludeCodes)) {
    const excluded = new Set(group.excludeCodes.map(canonicalizeCode));
    if (excluded.has(entry.effectiveCode)) return false;
  }
  if (Array.isArray(group.departments) && group.departments.length > 0) {
    const depts = new Set(group.departments.map((d) => String(d).trim().toUpperCase()));
    if (!depts.has(entry.department)) return false;
  }
  if (typeof group.minLevel === 'number') {
    if (entry.level === null || entry.level < group.minLevel) return false;
  }
  if (typeof group.maxLevel === 'number') {
    if (entry.level === null || entry.level > group.maxLevel) return false;
  }
  if (Array.isArray(group.attributes) && group.attributes.length > 0) {
    const requiredAttrs = group.attributes.map((a) => String(a).trim().toUpperCase());
    if (!requiredAttrs.some((attr) => entry.attributes.includes(attr))) return false;
  }
  if (typeof group.minCourseCredits === 'number' && entry.credits < group.minCourseCredits) {
    return false;
  }
  return true;
}

function isCourseAvailable(entry, group, programConsumed, crossProgramConsumed) {
  if (programConsumed.has(entry.key)) return false;
  if (group.allowDoubleCount === false && crossProgramConsumed.has(entry.key)) {
    return false;
  }
  return true;
}

function findSubstituteForGroup(pool, overrides, group, programConsumed, crossProgramConsumed, targetCode = null) {
  const subs = overrides.filter((o) => {
    if (o.action !== 'substitute' || !o.sourceCode) return false;
    if (targetCode !== null) {
      return canonicalizeCode(o.targetCode || '') === canonicalizeCode(targetCode);
    }
    return !o.targetCode;
  });

  for (const sub of subs) {
    const src = canonicalizeCode(sub.sourceCode);
    const match = pool.find(
      (entry) =>
        (entry.code === src || entry.effectiveCode === src) &&
        isCourseAvailable(entry, group, programConsumed, crossProgramConsumed)
    );
    if (match) return { entry: match, override: sub };
  }
  return null;
}

function evaluateAllOfGroup(group, pool, overrides, programConsumed, crossProgramConsumed) {
  const items = Array.isArray(group.courses) ? group.courses : [];
  const slotResults = [];
  const matchedCourses = [];
  let satisfiedCount = 0;
  let waivedCount = 0;

  for (const item of items) {
    const options = (Array.isArray(item) ? item : [item]).map(canonicalizeCode);
    const primaryCode = options[0];

    const matchedEntry = pool.find(
      (entry) =>
        !entry.isUnarticulatedTransfer &&
        options.includes(entry.effectiveCode) &&
        isCourseAvailable(entry, group, programConsumed, crossProgramConsumed)
    );

    if (matchedEntry) {
      programConsumed.add(matchedEntry.key);
      matchedCourses.push({ ...matchedEntry, isSubstitution: false });
      satisfiedCount++;
      slotResults.push({
        options,
        label: options.join(' or '),
        status: 'satisfied',
        matchedCourse: matchedEntry,
        isWaived: false
      });
      continue;
    }

    const subMatch = options
      .map((opt) => findSubstituteForGroup(pool, overrides, group, programConsumed, crossProgramConsumed, opt))
      .find(Boolean) || findSubstituteForGroup(pool, overrides, group, programConsumed, crossProgramConsumed, null);

    if (subMatch) {
      programConsumed.add(subMatch.entry.key);
      matchedCourses.push({ ...subMatch.entry, isSubstitution: true });
      satisfiedCount++;
      slotResults.push({
        options,
        label: options.join(' or '),
        status: 'satisfied',
        matchedCourse: subMatch.entry,
        isWaived: false,
        substitutedBy: subMatch.entry.code,
        overrideId: subMatch.override.id
      });
      continue;
    }

    const waiveOverride = overrides.find(
      (o) =>
        o.action === 'waive' &&
        o.targetCode &&
        options.includes(canonicalizeCode(o.targetCode))
    );

    if (waiveOverride) {
      satisfiedCount++;
      waivedCount++;
      slotResults.push({
        options,
        label: options.join(' or '),
        status: 'satisfied',
        matchedCourse: null,
        isWaived: true,
        note: waiveOverride.note || '',
        overrideId: waiveOverride.id
      });
      continue;
    }

    slotResults.push({
      options,
      label: options.join(' or '),
      status: 'remaining',
      matchedCourse: null,
      isWaived: false,
      missingCode: primaryCode
    });
  }

  const totalCount = items.length;
  const isSatisfied = satisfiedCount >= totalCount;
  return {
    id: group.id,
    name: group.name,
    type: group.type,
    status: isSatisfied ? 'satisfied' : 'remaining',
    isWaived: isSatisfied && waivedCount > 0,
    matchedCourses,
    slots: slotResults,
    earnedCount: satisfiedCount,
    requiredCount: totalCount,
    earnedCredits: roundCredits(matchedCourses.reduce((sum, c) => sum + c.credits, 0)),
    requiredCredits: null
  };
}

function matchesPoolCriteria(entry, group, explicitCodes) {
  if (group.type === 'pick_from') {
    if (entry.isUnarticulatedTransfer) return false;
    if (!explicitCodes.has(entry.effectiveCode)) return false;
    if (typeof group.minCourseCredits === 'number' && entry.credits < group.minCourseCredits) {
      return false;
    }
    return true;
  }
  return matchesFilterCriteria(entry, group);
}

function evaluatePoolGroup(group, pool, overrides, programConsumed, crossProgramConsumed) {
  const explicitCodes = group.type === 'pick_from'
    ? new Set((group.courses || []).map(canonicalizeCode))
    : null;

  const subOverrides = overrides.filter((o) => o.action === 'substitute' && o.sourceCode);
  const subSourceCodes = new Set(subOverrides.map((o) => canonicalizeCode(o.sourceCode)));

  const candidates = pool.filter((entry) => {
    if (!isCourseAvailable(entry, group, programConsumed, crossProgramConsumed)) return false;
    if (matchesPoolCriteria(entry, group, explicitCodes)) return true;
    return subSourceCodes.has(entry.code) || subSourceCodes.has(entry.effectiveCode);
  });

  const minCredits = typeof group.minCredits === 'number' ? group.minCredits : null;
  const minCourses = typeof group.minCourses === 'number' ? group.minCourses : null;

  const matchedCourses = [];
  let earnedCredits = 0;
  for (const entry of candidates) {
    const creditsMet = minCredits === null || earnedCredits >= minCredits;
    const coursesMet = minCourses === null || matchedCourses.length >= minCourses;
    if (creditsMet && coursesMet) break;
    const isSubstitution = !matchesPoolCriteria(entry, group, explicitCodes);
    matchedCourses.push({ ...entry, isSubstitution });
    programConsumed.add(entry.key);
    earnedCredits = roundCredits(earnedCredits + entry.credits);
  }

  const creditsMet = minCredits === null || earnedCredits >= minCredits;
  const coursesMet = minCourses === null || matchedCourses.length >= minCourses;
  const isSatisfied = creditsMet && coursesMet;

  return {
    id: group.id,
    name: group.name,
    type: group.type,
    status: isSatisfied ? 'satisfied' : 'remaining',
    isWaived: false,
    matchedCourses,
    earnedCount: matchedCourses.length,
    requiredCount: minCourses,
    earnedCredits,
    requiredCredits: minCredits,
    candidateCodes: group.type === 'pick_from' ? Array.from(explicitCodes) : null
  };
}

function evaluateTotalCreditsGroup(group, pool) {
  const earnedCredits = roundCredits(pool.reduce((sum, c) => sum + c.credits, 0));
  const minCredits = typeof group.minCredits === 'number' ? group.minCredits : 0;
  return {
    id: group.id,
    name: group.name,
    type: group.type,
    status: earnedCredits >= minCredits ? 'satisfied' : 'remaining',
    isWaived: false,
    matchedCourses: pool,
    earnedCount: pool.length,
    requiredCount: null,
    earnedCredits,
    requiredCredits: minCredits
  };
}

function evaluateProgram(program, pool, allOverrides, crossProgramConsumed) {
  const programOverrides = allOverrides.filter((o) => o.programId === program.id);
  const programConsumed = new Set();

  const orderedGroups = [...(program.groups || [])].sort(
    (a, b) => (GROUP_PRIORITY[a.type] ?? 99) - (GROUP_PRIORITY[b.type] ?? 99)
  );

  const resultById = new Map();

  for (const group of orderedGroups) {
    const groupOverrides = programOverrides.filter((o) => o.groupId === group.id);
    const groupWaive = groupOverrides.find((o) => o.action === 'waive' && !o.targetCode);

    if (groupWaive) {
      resultById.set(group.id, {
        id: group.id,
        name: group.name,
        type: group.type,
        status: 'satisfied',
        isWaived: true,
        note: groupWaive.note || '',
        overrideId: groupWaive.id,
        matchedCourses: [],
        slots: group.type === 'all_of'
          ? (group.courses || []).map((item) => ({
            options: (Array.isArray(item) ? item : [item]).map(canonicalizeCode),
            label: (Array.isArray(item) ? item : [item]).map(canonicalizeCode).join(' or '),
            status: 'satisfied',
            matchedCourse: null,
            isWaived: true
          }))
          : undefined,
        earnedCount: 0,
        requiredCount: group.minCourses ?? (group.type === 'all_of' ? (group.courses || []).length : null),
        earnedCredits: 0,
        requiredCredits: group.minCredits ?? null
      });
      continue;
    }

    let groupResult;
    if (group.type === 'all_of') {
      groupResult = evaluateAllOfGroup(group, pool, groupOverrides, programConsumed, crossProgramConsumed);
    } else if (group.type === 'pick_from' || group.type === 'filter_credits') {
      groupResult = evaluatePoolGroup(group, pool, groupOverrides, programConsumed, crossProgramConsumed);
    } else if (group.type === 'total_credits') {
      groupResult = evaluateTotalCreditsGroup(group, pool);
    } else {
      groupResult = {
        id: group.id,
        name: group.name,
        type: group.type,
        status: 'remaining',
        isWaived: false,
        matchedCourses: [],
        earnedCount: 0,
        requiredCount: null,
        earnedCredits: 0,
        requiredCredits: null
      };
    }

    resultById.set(group.id, groupResult);
  }

  if (program.type !== 'gened') {
    for (const key of programConsumed) {
      crossProgramConsumed.add(key);
    }
  }

  const groupsInDisplayOrder = (program.groups || []).map((g) => resultById.get(g.id));
  const satisfiedGroupsCount = groupsInDisplayOrder.filter((g) => g.status === 'satisfied').length;
  const totalGroupsCount = groupsInDisplayOrder.length;

  return {
    id: program.id,
    name: program.name,
    type: program.type,
    totalCreditsMin: program.totalCreditsMin ?? null,
    status: satisfiedGroupsCount === totalGroupsCount ? 'satisfied' : 'remaining',
    satisfiedGroupsCount,
    totalGroupsCount,
    groups: groupsInDisplayOrder
  };
}

/**
 * Evaluates a student's Schedule against their selected Degree Programs and Degree Requirement Overrides.
 */
export function evaluateDegreeAudit({ schedule, programsCatalog = [], catalogCourses = [] }) {
  const pool = buildScheduledCoursePool(schedule, catalogCourses);
  const totalCredits = roundCredits(pool.reduce((sum, c) => sum + c.credits, 0));

  const selectedIds = Array.isArray(schedule?.degreePrograms) ? schedule.degreePrograms : [];
  const overrides = Array.isArray(schedule?.degreeOverrides) ? schedule.degreeOverrides : [];

  const catalogById = new Map((programsCatalog || []).map((p) => [p.id, p]));
  const unknownProgramIds = [];
  const selectedPrograms = [];

  for (const id of selectedIds) {
    const program = catalogById.get(id);
    if (program) {
      selectedPrograms.push(program);
    } else if (typeof id === 'string' && id.trim()) {
      unknownProgramIds.push(id);
    }
  }

  const crossProgramConsumed = new Set();
  const programs = selectedPrograms.map((program) =>
    evaluateProgram(program, pool, overrides, crossProgramConsumed)
  );

  const genedWithMin = programs.find((p) => p.type === 'gened' && typeof p.totalCreditsMin === 'number');
  const totalCreditsMin = genedWithMin ? genedWithMin.totalCreditsMin : null;

  const satisfiedMajors = programs.filter((p) => p.type === 'major' && p.status === 'satisfied');
  const allGenedAndMinorSatisfied = programs
    .filter((p) => p.type === 'gened' || p.type === 'minor')
    .every((p) => p.status === 'satisfied');
  const creditsMet = totalCreditsMin === null || totalCredits >= totalCreditsMin;

  const graduationReady =
    unknownProgramIds.length === 0 &&
    satisfiedMajors.length >= 1 &&
    allGenedAndMinorSatisfied &&
    creditsMet;

  return {
    totalCredits,
    totalCreditsMin,
    unknownProgramIds,
    programs,
    graduationReady,
    overallStatus: graduationReady ? 'Graduation Ready' : 'Remaining'
  };
}

function buildCatalogEntries(catalogCourses = []) {
  return (catalogCourses || [])
    .filter((c) => c && c.code)
    .map((c) => {
      const code = canonicalizeCode(c.code);
      const { department, level } = parseCourseCodeMetadata(code);
      const attributes = Array.isArray(c.attributes)
        ? c.attributes.map((a) => String(a).trim().toUpperCase()).filter(Boolean)
        : [];
      return {
        code,
        effectiveCode: code,
        credits: roundCredits(c.credits),
        department,
        level,
        attributes,
        isUnarticulatedTransfer: false
      };
    });
}

/**
 * Computes static Requirement Group eligibility per Catalog Course across selected Degree Programs.
 * Matches all_of, pick_from (respecting minCourseCredits), and filter_credits in selected program
 * and group display order, excluding total_credits and totalCreditsMin.
 */
export function getCatalogProgramEligibility(selectedProgramIds = [], programsCatalog = [], catalogCourses = []) {
  const eligMap = new Map();
  if (!Array.isArray(selectedProgramIds) || selectedProgramIds.length === 0) return eligMap;

  const programMap = new Map((programsCatalog || []).map((p) => [p.id, p]));
  const catalogEntries = buildCatalogEntries(catalogCourses);
  const catalogByCode = new Map(catalogEntries.map((e) => [e.code, e]));
  const seenPrograms = new Set();

  for (const rawId of selectedProgramIds) {
    if (!rawId || seenPrograms.has(rawId)) continue;
    seenPrograms.add(rawId);

    const progDef = programMap.get(rawId);
    if (!progDef) continue;
    const meta = getProgramMeta(progDef);

    for (const group of progDef.groups || []) {
      if (!group || group.type === 'total_credits') continue;

      const matchingCodes = [];
      if (group.type === 'all_of') {
        for (const item of group.courses || []) {
          const opts = Array.isArray(item) ? item : [item];
          for (const opt of opts) {
            if (opt) matchingCodes.push(canonicalizeCode(opt));
          }
        }
      } else if (group.type === 'pick_from') {
        const minC = typeof group.minCourseCredits === 'number' ? group.minCourseCredits : null;
        for (const raw of group.courses || []) {
          if (!raw) continue;
          const code = canonicalizeCode(raw);
          if (minC !== null) {
            const cat = catalogByCode.get(code);
            if (cat && cat.credits < minC) continue;
          }
          matchingCodes.push(code);
        }
      } else if (group.type === 'filter_credits') {
        for (const entry of catalogEntries) {
          if (matchesFilterCriteria(entry, group)) {
            matchingCodes.push(entry.code);
          }
        }
      }

      for (const code of new Set(matchingCodes)) {
        if (!eligMap.has(code)) {
          eligMap.set(code, []);
        }
        const list = eligMap.get(code);
        let existing = list.find((item) => item.programId === progDef.id);
        if (!existing) {
          existing = {
            programId: progDef.id,
            programName: progDef.name,
            programType: progDef.type,
            meta,
            groups: []
          };
          list.push(existing);
        }
        if (!existing.groups.some((g) => g.groupId === group.id)) {
          existing.groups.push({
            groupId: group.id,
            groupName: group.name,
            groupType: group.type
          });
        }
      }
    }
  }

  return eligMap;
}

/**
 * Computes Map<programId, Set<string>> of Catalog Course codes that can satisfy at least one
 * currently unmet Requirement Group within each audited Degree Program.
 */
export function getNeededCourseCodesByProgram(auditResult, programsCatalog = [], catalogCourses = []) {
  const byProgram = new Map();
  if (!auditResult || !Array.isArray(auditResult.programs)) return byProgram;

  const programMap = new Map((programsCatalog || []).map((p) => [p.id, p]));
  const catalogEntries = buildCatalogEntries(catalogCourses);
  const catalogByCode = new Map(catalogEntries.map((e) => [e.code, e]));

  for (const progResult of auditResult.programs) {
    const neededCodes = new Set();
    byProgram.set(progResult.id, neededCodes);

    const programDef = programMap.get(progResult.id);
    if (!programDef) continue;
    const groupDefMap = new Map((programDef.groups || []).map((g) => [g.id, g]));

    for (const groupResult of progResult.groups) {
      if (groupResult.status === 'satisfied') continue;
      const groupDef = groupDefMap.get(groupResult.id);
      if (!groupDef) continue;

      if (groupResult.type === 'all_of') {
        for (const slot of groupResult.slots || []) {
          if (slot.status === 'remaining') {
            for (const code of slot.options) neededCodes.add(code);
          }
        }
      } else if (groupResult.type === 'pick_from') {
        const minC = typeof groupDef.minCourseCredits === 'number' ? groupDef.minCourseCredits : null;
        for (const raw of groupDef.courses || []) {
          if (!raw) continue;
          const code = canonicalizeCode(raw);
          if (minC !== null) {
            const cat = catalogByCode.get(code);
            if (cat && cat.credits < minC) continue;
          }
          neededCodes.add(code);
        }
      } else if (groupResult.type === 'filter_credits') {
        for (const entry of catalogEntries) {
          if (matchesFilterCriteria(entry, groupDef)) {
            neededCodes.add(entry.code);
          }
        }
      }
    }
  }

  return byProgram;
}

/**
 * Computes the union set of Catalog Course codes that can satisfy at least one currently unmet Requirement Group.
 */
export function getNeededCourseCodesForAudit(auditResult, programsCatalog = [], catalogCourses = []) {
  const neededCodes = new Set();
  const byProgram = getNeededCourseCodesByProgram(auditResult, programsCatalog, catalogCourses);
  for (const codes of byProgram.values()) {
    for (const code of codes) {
      neededCodes.add(code);
    }
  }
  return neededCodes;
}

/**
 * Maps each scheduled course coordinate (coordId) to its ordered Degree Audit-attributed
 * Degree Program matches, skipping total_credits groups and preserving isSubstitution per group.
 */
export function buildCourseBadgeAttribution(degreeAudit) {
  const attributionMap = new Map();
  if (!degreeAudit || !Array.isArray(degreeAudit.programs)) {
    return attributionMap;
  }

  for (const prog of degreeAudit.programs) {
    if (!prog || !prog.id) continue;
    const meta = getProgramMeta(prog);

    for (const group of prog.groups || []) {
      if (!group || group.type === 'total_credits') continue;

      for (const matched of group.matchedCourses || []) {
        if (!matched || !matched.coordId) continue;

        let programMatches = attributionMap.get(matched.coordId);
        if (!programMatches) {
          programMatches = [];
          attributionMap.set(matched.coordId, programMatches);
        }

        let programEntry = programMatches.find((p) => p.programId === prog.id);
        if (!programEntry) {
          programEntry = {
            programId: prog.id,
            programName: prog.name,
            programType: prog.type,
            meta,
            groups: []
          };
          programMatches.push(programEntry);
        }

        const existingGroup = programEntry.groups.find((g) => g.groupId === group.id);
        if (!existingGroup) {
          programEntry.groups.push({
            groupId: group.id,
            groupName: group.name,
            groupType: group.type,
            isSubstitution: Boolean(matched.isSubstitution)
          });
        } else if (matched.isSubstitution) {
          existingGroup.isSubstitution = true;
        }
      }
    }
  }

  return attributionMap;
}
