/* PROTOTYPE ONLY — Requirement Satisfaction Badge attribution & demo scenario (#59) */
import { canonicalizeCode } from '../utils/requirementEngine'
import { parseCourseCodeMetadata } from '../utils/degreeAudit'

export const PROTOTYPE_VARIANTS = [
  { key: 'A', label: 'A (Inline Strip Pills)' },
  { key: 'B', label: 'B (Two-Row Card Tray)' },
  { key: 'C', label: 'C (Color Dots & Legend)' },
  { key: 'D', label: 'D (Program + Group Chips)' },
  { key: 'E', label: 'E (Inline Pills + Color Rail)' },
]

export const PROGRAM_META = {
  'gened-core': {
    abbr: 'GE',
    shortName: 'GenEd',
    color: '#89dceb',
    rgb: '137, 220, 235',
    typeLabel: 'GenEd',
  },
  'cs-major': {
    abbr: 'CS',
    shortName: 'CS Major',
    color: '#cba6f7',
    rgb: '203, 166, 247',
    typeLabel: 'Major',
  },
  'math-major': {
    abbr: 'MATH',
    shortName: 'Math Major',
    color: '#89b4fa',
    rgb: '137, 180, 250',
    typeLabel: 'Major',
  },
  'ds-major': {
    abbr: 'DS',
    shortName: 'Data Sci',
    color: '#fab387',
    rgb: '250, 179, 135',
    typeLabel: 'Major',
  },
  'cs-minor': {
    abbr: 'CS-m',
    shortName: 'CS Minor',
    color: '#94e2d5',
    rgb: '148, 226, 213',
    typeLabel: 'Minor',
  },
  'math-minor': {
    abbr: 'M-m',
    shortName: 'Math Min',
    color: '#a6e3a1',
    rgb: '166, 227, 161',
    typeLabel: 'Minor',
  },
}

const FALLBACK_COLORS = [
  { color: '#f5c2e7', rgb: '245, 194, 231' },
  { color: '#f9e2af', rgb: '249, 226, 175' },
  { color: '#b4befe', rgb: '180, 190, 254' },
]

export function getProgramMeta(program) {
  if (!program) {
    return { abbr: 'PRG', shortName: 'Program', color: '#89b4fa', rgb: '137, 180, 250', typeLabel: 'Program' }
  }
  if (PROGRAM_META[program.id]) {
    return PROGRAM_META[program.id]
  }
  const words = String(program.name || program.id || 'PRG').trim().split(/\s+/)
  const initials = words.map((w) => w[0]).join('').toUpperCase().slice(0, 3) || 'PRG'
  const abbr = program.type === 'minor' ? `${initials}-m` : initials
  const fallback = FALLBACK_COLORS[Math.abs(String(program.id).length) % FALLBACK_COLORS.length]
  return {
    abbr,
    shortName: program.name || program.id,
    color: fallback.color,
    rgb: fallback.rgb,
    typeLabel: program.type === 'gened' ? 'GenEd' : program.type === 'minor' ? 'Minor' : 'Major',
  }
}

export function buildDemoSchedule(catalogCourses = []) {
  const byCode = new Map()
  for (const c of catalogCourses || []) {
    if (c?.code) {
      byCode.set(canonicalizeCode(c.code), c)
    }
  }

  const pick = (code, extra = {}) => {
    const found = byCode.get(canonicalizeCode(code))
    return {
      code,
      name: found?.name || code,
      credits: found?.credits ?? 1,
      description: found?.description || `${code} course description.`,
      prerequisites: found?.prerequisites || [],
      corequisites: found?.corequisites || [],
      attributes: found?.attributes || [],
      ...extra,
    }
  }

  return {
    studentName: 'Alex Rivera (Demo)',
    degreePrograms: ['gened-core', 'cs-major', 'math-minor', 'ds-major'],
    degreeOverrides: [],
    transferCourses: [
      {
        code: 'APCALC',
        name: 'AP Calculus BC',
        credits: 1,
        description: 'Pre-college AP Calculus BC transfer credit.',
        isTransfer: true,
        institution: 'College Board AP',
        satisfiesCourse: 'MATH101',
      },
      {
        code: 'APART',
        name: 'AP Art History (Unarticulated)',
        credits: 1,
        description: 'Unarticulated transfer elective without a Catalog Course equivalency.',
        isTransfer: true,
        institution: 'College Board AP',
        satisfiesCourse: '',
      },
    ],
    years: [
      // Year 1: Fall, Spring, Summer
      [
        [pick('CS120'), pick('ENG101'), pick('PSY101'), pick('ART110')],
        [pick('CS220'), pick('MATH215'), pick('CS350'), pick('ENG200')],
        [],
      ],
      // Year 2
      [
        [pick('CS310'), pick('CS240'), pick('BIO105'), pick('HIST150')],
        [pick('MATH230'), pick('CS320'), pick('CS390', { isWaived: true }), pick('PHIL101')],
        [],
      ],
      // Year 3 (courses beyond full group quotas receive 0 badges on Schedule)
      [
        [pick('CS380'), pick('MUS105')],
        [],
        [],
      ],
      // Year 4
      [[], [], []],
    ],
  }
}

/**
 * Maps evaluateDegreeAudit matchedCourses back to schedule coordinates:
 * `transfer-${cIdx}` and `term-${yIdx}-${tIdx}-${cIdx}`.
 */
export function computeScheduleBadgeMap(schedule, degreeAudit) {
  const badgeMap = new Map()
  if (!schedule || !degreeAudit || !Array.isArray(degreeAudit.programs)) {
    return badgeMap
  }

  // Mirror buildScheduledCoursePool's sequential index + key convention
  const keyToCoord = new Map()
  let idx = 0

  for (let cIdx = 0; cIdx < (schedule.transferCourses || []).length; cIdx++) {
    const tc = schedule.transferCourses[cIdx]
    if (!tc || !tc.code) continue
    const key = `transfer:${idx++}:${canonicalizeCode(tc.code)}`
    keyToCoord.set(key, `transfer-${cIdx}`)
  }

  const years = schedule.years || []
  for (let yIdx = 0; yIdx < years.length; yIdx++) {
    const year = years[yIdx] || []
    for (let tIdx = 0; tIdx < year.length; tIdx++) {
      const term = year[tIdx] || []
      for (let cIdx = 0; cIdx < term.length; cIdx++) {
        const c = term[cIdx]
        if (!c || !c.code) continue
        const key = `term:${idx++}:${canonicalizeCode(c.code)}`
        keyToCoord.set(key, `term-${yIdx}-${tIdx}-${cIdx}`)
      }
    }
  }

  for (const prog of degreeAudit.programs) {
    const meta = getProgramMeta(prog)
    for (const group of prog.groups || []) {
      if (group.type === 'total_credits') continue
      for (const matched of group.matchedCourses || []) {
        const coord = keyToCoord.get(matched.key)
        if (!coord) continue

        if (!badgeMap.has(coord)) {
          badgeMap.set(coord, [])
        }
        const list = badgeMap.get(coord)
        let existing = list.find((item) => item.programId === prog.id)
        if (!existing) {
          existing = {
            programId: prog.id,
            programName: prog.name,
            programType: prog.type,
            meta,
            groups: [],
          }
          list.push(existing)
        }
        if (!existing.groups.some((g) => g.groupId === group.id)) {
          existing.groups.push({
            groupId: group.id,
            groupName: group.name,
            groupType: group.type,
          })
        }
      }
    }
  }

  return badgeMap
}

function matchesStaticFilter(courseEntry, group) {
  if (Array.isArray(group.excludeCodes)) {
    const excluded = new Set(group.excludeCodes.map(canonicalizeCode))
    if (excluded.has(courseEntry.code)) return false
  }
  if (Array.isArray(group.departments) && group.departments.length > 0) {
    const depts = new Set(group.departments.map((d) => String(d).trim().toUpperCase()))
    if (!depts.has(courseEntry.department)) return false
  }
  if (typeof group.minLevel === 'number') {
    if (courseEntry.level === null || courseEntry.level < group.minLevel) return false
  }
  if (typeof group.maxLevel === 'number') {
    if (courseEntry.level === null || courseEntry.level > group.maxLevel) return false
  }
  if (Array.isArray(group.attributes) && group.attributes.length > 0) {
    const requiredAttrs = group.attributes.map((a) => String(a).trim().toUpperCase())
    if (!requiredAttrs.some((attr) => courseEntry.attributes.includes(attr))) return false
  }
  if (typeof group.minCourseCredits === 'number' && courseEntry.credits < group.minCourseCredits) {
    return false
  }
  return true
}

/**
 * Pure static program eligibility for unscheduled Catalog Courses across selected Degree Programs.
 * Includes `all_of`, `pick_from`, and `filter_credits`; excludes `total_credits`.
 */
export function computeCatalogEligibilityMap(degreeAudit, programsCatalog = [], catalogCourses = []) {
  const eligMap = new Map()
  if (!degreeAudit || !Array.isArray(degreeAudit.programs)) return eligMap

  const programMap = new Map((programsCatalog || []).map((p) => [p.id, p]))
  const parsedCatalog = (catalogCourses || []).map((c) => {
    const code = canonicalizeCode(c.code)
    const { department, level } = parseCourseCodeMetadata(code)
    const attributes = Array.isArray(c.attributes)
      ? c.attributes.map((a) => String(a).trim().toUpperCase())
      : []
    return {
      code,
      credits: Number(c.credits) || 0,
      department,
      level,
      attributes,
    }
  })

  for (const progResult of degreeAudit.programs) {
    const progDef = programMap.get(progResult.id)
    if (!progDef) continue
    const meta = getProgramMeta(progDef)

    for (const group of progDef.groups || []) {
      if (group.type === 'total_credits') continue

      const matchingCodes = []
      if (group.type === 'all_of') {
        for (const item of group.courses || []) {
          const opts = Array.isArray(item) ? item : [item]
          for (const opt of opts) matchingCodes.push(canonicalizeCode(opt))
        }
      } else if (group.type === 'pick_from') {
        const minC = typeof group.minCourseCredits === 'number' ? group.minCourseCredits : null
        for (const raw of group.courses || []) {
          const code = canonicalizeCode(raw)
          if (minC !== null) {
            const cat = parsedCatalog.find((entry) => entry.code === code)
            if (cat && cat.credits < minC) continue
          }
          matchingCodes.push(code)
        }
      } else if (group.type === 'filter_credits') {
        for (const entry of parsedCatalog) {
          if (matchesStaticFilter(entry, group)) {
            matchingCodes.push(entry.code)
          }
        }
      }

      for (const code of new Set(matchingCodes)) {
        if (!eligMap.has(code)) {
          eligMap.set(code, [])
        }
        const list = eligMap.get(code)
        let existing = list.find((item) => item.programId === progDef.id)
        if (!existing) {
          existing = {
            programId: progDef.id,
            programName: progDef.name,
            programType: progDef.type,
            meta,
            groups: [],
          }
          list.push(existing)
        }
        if (!existing.groups.some((g) => g.groupId === group.id)) {
          existing.groups.push({
            groupId: group.id,
            groupName: group.name,
            groupType: group.type,
          })
        }
      }
    }
  }

  return eligMap
}
