// PROTOTYPE ONLY — throwaway mock data & lightweight Degree Audit evaluator for UI exploration (#43).

export const PROTOTYPE_COURSE_ATTRIBUTES = {
  CS120: { gened: ['quantitative'], dept: 'CS', level: 100 },
  CS220: { gened: [], dept: 'CS', level: 200 },
  CS240: { gened: [], dept: 'CS', level: 200 },
  CS350: { gened: [], dept: 'CS', level: 300 },
  MATH101: { gened: ['quantitative'], dept: 'MATH', level: 100 },
  MATH102: { gened: ['quantitative'], dept: 'MATH', level: 100 },
  MATH210: { gened: [], dept: 'MATH', level: 200 },
  PHYS200: { gened: ['natural_science'], dept: 'PHYS', level: 200 },
  BIO101: { gened: ['natural_science'], dept: 'BIO', level: 100 },
  CHEM101: { gened: ['natural_science'], dept: 'CHEM', level: 100 },
  ENG101: { gened: ['writing', 'humanities'], dept: 'ENG', level: 100 },
  HIST101: { gened: ['humanities'], dept: 'HIST', level: 100 },
  PHIL110: { gened: ['humanities'], dept: 'PHIL', level: 100 },
  ECON101: { gened: ['social_science'], dept: 'ECON', level: 100 },
  PSYC101: { gened: ['social_science'], dept: 'PSYC', level: 100 },
}

export const PROTOTYPE_EXTRA_CATALOG = [
  { id: 101, code: 'MATH102', name: 'Calculus II', credits: 1, description: 'Integration techniques, series, and differential equations.', prerequisites: [['MATH101']], corequisites: [] },
  { id: 102, code: 'MATH210', name: 'Linear Algebra', credits: 1, description: 'Vector spaces, matrices, eigenvalues, and linear transformations.', prerequisites: [['MATH101']], corequisites: [] },
  { id: 103, code: 'ENG101', name: 'Academic Writing & Rhetoric', credits: 1, description: 'Foundations of analytical writing and argumentation.', prerequisites: [], corequisites: [] },
  { id: 104, code: 'HIST101', name: 'World History to 1500', credits: 1, description: 'Survey of major civilizations and cultural exchanges.', prerequisites: [], corequisites: [] },
  { id: 105, code: 'PHIL110', name: 'Ethics & Moral Reasoning', credits: 1, description: 'Classical and contemporary ethical frameworks.', prerequisites: [], corequisites: [] },
  { id: 106, code: 'ECON101', name: 'Principles of Microeconomics', credits: 1, description: 'Supply, demand, market structure, and consumer choice.', prerequisites: [], corequisites: [] },
  { id: 107, code: 'PSYC101', name: 'Introduction to Psychology', credits: 1, description: 'Perception, learning, memory, and human behavior.', prerequisites: [], corequisites: [] },
  { id: 108, code: 'BIO101', name: 'General Biology', credits: 1, description: 'Cellular structure, genetics, and evolutionary principles.', prerequisites: [], corequisites: [] },
]

export const PROTOTYPE_DEGREE_PROGRAMS = [
  {
    id: 'gened-core',
    name: 'General Education Core',
    type: 'gened',
    isDefault: true,
    groups: [
      {
        id: 'gened-writing',
        name: 'First-Year Writing',
        primitive: 'all_of',
        required: [['ENG101']],
      },
      {
        id: 'gened-humanities',
        name: 'Humanities Distribution',
        primitive: 'pick_from',
        minCourses: 2,
        pool: ['ENG101', 'HIST101', 'PHIL110'],
      },
      {
        id: 'gened-science-quant',
        name: 'Natural Science & Quantitative',
        primitive: 'filter_credits',
        minCredits: 2,
        attribute: 'natural_science',
        altAttribute: 'quantitative',
      },
      {
        id: 'gened-total',
        name: 'Overall Graduation Credits',
        primitive: 'total_credits',
        minCredits: 16,
      },
    ],
  },
  {
    id: 'cs-major',
    name: 'B.S. Computer Science',
    type: 'major',
    isDefault: false,
    groups: [
      {
        id: 'cs-core',
        name: 'CS Core Sequence',
        primitive: 'all_of',
        required: [['CS120'], ['CS220'], ['CS350']],
      },
      {
        id: 'cs-math',
        name: 'Mathematics Foundation',
        primitive: 'all_of',
        required: [['MATH101'], ['MATH102', 'MATH210']],
      },
      {
        id: 'cs-electives',
        name: 'CS Electives (200+ Level)',
        primitive: 'filter_credits',
        minCredits: 2,
        dept: 'CS',
        minLevel: 200,
      },
    ],
  },
  {
    id: 'math-minor',
    name: 'Mathematics Minor',
    type: 'minor',
    isDefault: false,
    groups: [
      {
        id: 'math-minor-core',
        name: 'Calculus Sequence',
        primitive: 'all_of',
        required: [['MATH101'], ['MATH102']],
      },
      {
        id: 'math-minor-upper',
        name: 'Upper-Level Math',
        primitive: 'pick_from',
        minCourses: 1,
        pool: ['MATH210'],
      },
    ],
  },
]

export function enrichPrototypeCatalog(baseCatalog) {
  const byCode = new Map()
  ;[...baseCatalog, ...PROTOTYPE_EXTRA_CATALOG].forEach((c) => {
    const code = c.code.toUpperCase()
    if (!byCode.has(code)) {
      byCode.set(code, {
        ...c,
        attributes: PROTOTYPE_COURSE_ATTRIBUTES[code] || { gened: [], dept: code.replace(/\d+.*$/, ''), level: 100 },
      })
    }
  })
  return Array.from(byCode.values())
}

export function getScheduledCourseEntries(schedule) {
  const entries = []
  ;(schedule.transferCourses || []).forEach((c) => {
    entries.push({
      code: (c.satisfiesCourse || c.code || '').toUpperCase(),
      rawCode: (c.code || '').toUpperCase(),
      name: c.name,
      credits: Number(c.credits) || 0,
      source: 'transfer',
    })
  })
  ;(schedule.years || []).forEach((year, yIdx) => {
    year.forEach((term, tIdx) => {
      term.forEach((c) => {
        entries.push({
          code: (c.code || '').toUpperCase(),
          rawCode: (c.code || '').toUpperCase(),
          name: c.name,
          credits: Number(c.credits) || 0,
          source: `Y${yIdx + 1} T${tIdx + 1}`,
        })
      })
    })
  })
  return entries
}

export function doesCourseMatchGroup(course, group) {
  const code = course.code.toUpperCase()
  const attrs = course.attributes || PROTOTYPE_COURSE_ATTRIBUTES[code] || { gened: [], dept: code.replace(/\d+.*$/, ''), level: 100 }
  if (group.primitive === 'all_of') {
    return group.required.some((slot) => slot.includes(code))
  }
  if (group.primitive === 'pick_from') {
    return group.pool.includes(code)
  }
  if (group.primitive === 'filter_credits') {
    if (group.dept && attrs.dept !== group.dept) return false
    if (group.minLevel && attrs.level < group.minLevel) return false
    if (group.attribute) {
      const hasMain = (attrs.gened || []).includes(group.attribute)
      const hasAlt = group.altAttribute && (attrs.gened || []).includes(group.altAttribute)
      return hasMain || hasAlt
    }
    return true
  }
  return group.primitive === 'total_credits'
}

export function evaluatePrototypeAudit(schedule, selectedProgramIds, overrides, catalog) {
  const scheduled = getScheduledCourseEntries(schedule)
  const catalogMap = new Map(catalog.map((c) => [c.code.toUpperCase(), c]))
  const totalScheduledCredits = scheduled.reduce((sum, c) => sum + c.credits, 0)

  const programs = PROTOTYPE_DEGREE_PROGRAMS.filter((p) => selectedProgramIds.includes(p.id)).map((program) => {
    // Intra-program double-counting disallowed (except total_credits), deterministic order: all_of -> pick_from -> filter_credits
    const usedInProgram = new Set()
    const orderWeight = { all_of: 1, pick_from: 2, filter_credits: 3, total_credits: 4 }
    const sortedGroups = [...program.groups].sort((a, b) => orderWeight[a.primitive] - orderWeight[b.primitive])

    const evaluatedById = new Map()
    sortedGroups.forEach((group) => {
      const groupOverrides = overrides.filter((o) => o.programId === program.id && o.groupId === group.id)
      const isGroupWaived = groupOverrides.some((o) => o.type === 'waive')
      const subCodes = groupOverrides.filter((o) => o.type === 'substitute').map((o) => o.courseCode.toUpperCase())

      let status = 'remaining'
      let progressLabel = ''
      let matchedCourses = []
      let missingItems = []

      if (group.primitive === 'all_of') {
        const slotResults = group.required.map((slot) => {
          const hit = scheduled.find((s) => !usedInProgram.has(s.code) && (slot.includes(s.code) || subCodes.includes(s.code)))
          if (hit) {
            usedInProgram.add(hit.code)
            matchedCourses.push(hit)
            return { slot, satisfiedBy: hit }
          }
          missingItems.push(slot.join(' or '))
          return { slot, satisfiedBy: null }
        })
        const doneCount = slotResults.filter((r) => r.satisfiedBy).length
        progressLabel = `${doneCount}/${group.required.length} required`
        status = isGroupWaived ? 'waived' : doneCount === group.required.length ? 'satisfied' : 'remaining'
      } else if (group.primitive === 'pick_from') {
        const hits = scheduled.filter(
          (s) => !usedInProgram.has(s.code) && (group.pool.includes(s.code) || subCodes.includes(s.code))
        )
        const taken = hits.slice(0, group.minCourses)
        taken.forEach((h) => usedInProgram.add(h.code))
        matchedCourses = taken
        missingItems = group.pool.filter((code) => !taken.some((t) => t.code === code))
        progressLabel = `${taken.length}/${group.minCourses} courses`
        status = isGroupWaived ? 'waived' : taken.length >= group.minCourses ? 'satisfied' : 'remaining'
      } else if (group.primitive === 'filter_credits') {
        const hits = scheduled.filter((s) => {
          if (usedInProgram.has(s.code)) return false
          if (subCodes.includes(s.code)) return true
          const cat = catalogMap.get(s.code)
          return cat ? doesCourseMatchGroup(cat, group) : false
        })
        let cr = 0
        hits.forEach((h) => {
          if (cr < group.minCredits) {
            usedInProgram.add(h.code)
            matchedCourses.push(h)
            cr += h.credits
          }
        })
        progressLabel = `${cr}/${group.minCredits} cr`
        status = isGroupWaived ? 'waived' : cr >= group.minCredits ? 'satisfied' : 'remaining'
      } else if (group.primitive === 'total_credits') {
        progressLabel = `${totalScheduledCredits}/${group.minCredits} cr`
        status = isGroupWaived ? 'waived' : totalScheduledCredits >= group.minCredits ? 'satisfied' : 'remaining'
      }

      evaluatedById.set(group.id, {
        ...group,
        status,
        isWaived: isGroupWaived,
        progressLabel,
        matchedCourses,
        missingItems,
        overrides: groupOverrides,
      })
    })

    const groups = program.groups.map((g) => evaluatedById.get(g.id))
    const satisfiedCount = groups.filter((g) => g.status === 'satisfied' || g.status === 'waived').length
    const isComplete = satisfiedCount === groups.length

    return {
      ...program,
      groups,
      satisfiedCount,
      totalGroups: groups.length,
      isComplete,
    }
  })

  const hasMajor = programs.some((p) => p.type === 'major')
  const allComplete = programs.every((p) => p.isComplete)
  const totalGroups = programs.reduce((sum, p) => sum + p.totalGroups, 0)
  const satisfiedGroups = programs.reduce((sum, p) => sum + p.satisfiedCount, 0)

  return {
    programs,
    totalScheduledCredits,
    totalGroups,
    satisfiedGroups,
    overallStatus: hasMajor && allComplete ? 'Graduation Ready' : 'Remaining',
    hasMajor,
  }
}
