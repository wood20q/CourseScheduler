export function createEmptySchedule() {
  return {
    transferCourses: [],
    years: Array.from({ length: 4 }, () => Array.from({ length: 3 }, () => [])),
    degreePrograms: [],
    degreeOverrides: []
  };
}

export function isLegacySchedule(data) {
  return (
    Array.isArray(data) &&
    data.length === 4 &&
    data.every((y) => Array.isArray(y) && y.length === 3)
  );
}

export function isModernSchedule(data) {
  return Boolean(
    data &&
    typeof data === 'object' &&
    !Array.isArray(data) &&
    Array.isArray(data.years) &&
    data.years.length === 4 &&
    data.years.every((y) => Array.isArray(y) && y.length === 3) &&
    Array.isArray(data.transferCourses || [])
  );
}

export function migrateSchedule(data) {
  if (isModernSchedule(data)) {
    return {
      transferCourses: Array.isArray(data.transferCourses)
        ? data.transferCourses.map((c) => ({ ...c, credits: Number(c.credits) || 0 }))
        : [],
      years: data.years.map((year) =>
        year.map((term) =>
          term.map((c) => ({ ...c, credits: Number(c.credits) || 0 }))
        )
      ),
      degreePrograms: Array.isArray(data.degreePrograms)
        ? data.degreePrograms.filter((id) => typeof id === 'string' && id.trim().length > 0)
        : [],
      degreeOverrides: Array.isArray(data.degreeOverrides)
        ? data.degreeOverrides.filter((o) => o && typeof o === 'object')
        : []
    };
  }

  if (isLegacySchedule(data)) {
    return {
      transferCourses: [],
      years: data.map((year) =>
        year.map((term) =>
          term.map((c) => ({ ...c, credits: Number(c.credits) || 0 }))
        )
      ),
      degreePrograms: [],
      degreeOverrides: []
    };
  }

  return createEmptySchedule();
}

function validateCourse(course, locationName) {
  if (!course || typeof course !== 'object' || !course.code || !(course.name || course.title)) {
    return `Invalid course found in ${locationName}: each course requires a code and title/name.`;
  }
  if (course.credits !== undefined && isNaN(Number(course.credits))) {
    return `Invalid course found in ${locationName}: credits must be a valid number.`;
  }
  return null;
}

export function validateSchedule(data) {
  if (!data || typeof data !== 'object') {
    return "Invalid schedule format: schedule must be an object or array.";
  }

  // Check modern schema
  if (!Array.isArray(data) && Array.isArray(data.years)) {
    if (data.years.length !== 4) {
      return "Invalid schedule format: must contain 4 years.";
    }
    if (data.transferCourses && !Array.isArray(data.transferCourses)) {
      return "Invalid format: transferCourses must be a list of courses.";
    }
    if (Array.isArray(data.transferCourses)) {
      for (const course of data.transferCourses) {
        const err = validateCourse(course, "Transfer Credits Section");
        if (err) return err;
      }
    }
    for (let y = 0; y < 4; y++) {
      if (!Array.isArray(data.years[y]) || data.years[y].length !== 3) {
        return `Invalid format in Year ${y + 1}: each year must have 3 terms.`;
      }
      for (let t = 0; t < 3; t++) {
        if (!Array.isArray(data.years[y][t])) {
          return `Invalid format in Year ${y + 1}, Term ${t + 1}: term must be a list of courses.`;
        }
        for (const course of data.years[y][t]) {
          const err = validateCourse(course, `Year ${y + 1}, Term ${t + 1}`);
          if (err) return err;
        }
      }
    }
    if (data.degreePrograms !== undefined) {
      if (!Array.isArray(data.degreePrograms) || !data.degreePrograms.every((id) => typeof id === 'string')) {
        return "Invalid format: degreePrograms must be a list of program IDs.";
      }
    }
    if (data.degreeOverrides !== undefined) {
      if (!Array.isArray(data.degreeOverrides)) {
        return "Invalid format: degreeOverrides must be a list of override records.";
      }
      for (const ov of data.degreeOverrides) {
        if (!ov || typeof ov !== 'object' || !ov.programId || !ov.groupId || !['waive', 'substitute'].includes(ov.action)) {
          return "Invalid format: each degreeOverride requires programId, groupId, and action ('waive' or 'substitute').";
        }
      }
    }
    return null;
  }

  // Check legacy schema
  if (Array.isArray(data)) {
    if (data.length !== 4) {
      return "Invalid schedule format: must be an array of 4 years.";
    }
    for (let y = 0; y < 4; y++) {
      if (!Array.isArray(data[y]) || data[y].length !== 3) {
        return `Invalid format in Year ${y + 1}: each year must have 3 terms.`;
      }
      for (let t = 0; t < 3; t++) {
        if (!Array.isArray(data[y][t])) {
          return `Invalid format in Year ${y + 1}, Term ${t + 1}: term must be a list of courses.`;
        }
        for (const course of data[y][t]) {
          const err = validateCourse(course, `Year ${y + 1}, Term ${t + 1}`);
          if (err) return err;
        }
      }
    }
    if (data.degreePrograms !== undefined) {
      if (!Array.isArray(data.degreePrograms) || !data.degreePrograms.every((id) => typeof id === 'string')) {
        return "Invalid format: degreePrograms must be a list of program IDs.";
      }
    }
    if (data.degreeOverrides !== undefined) {
      if (!Array.isArray(data.degreeOverrides)) {
        return "Invalid format: degreeOverrides must be a list of override records.";
      }
      for (const ov of data.degreeOverrides) {
        if (!ov || typeof ov !== 'object' || !ov.programId || !ov.groupId || !['waive', 'substitute'].includes(ov.action)) {
          return "Invalid format: each degreeOverride requires programId, groupId, and action ('waive' or 'substitute').";
        }
      }
    }
    return null;
  }

  return "Invalid schedule format.";
}

export function calculateCredits(courses) {
  if (!Array.isArray(courses)) return 0;
  const raw = courses.reduce((sum, c) => sum + (Number(c?.credits) || 0), 0);
  return Math.round(raw * 100) / 100;
}

export function calculateTotalCredits(schedule) {
  if (!schedule) return 0;
  if (Array.isArray(schedule)) {
    return calculateCredits(schedule.flat(2));
  }
  const transferTotal = calculateCredits(schedule.transferCourses || []);
  const yearsTotal = calculateCredits((schedule.years || []).flat(2));
  return Math.round((transferTotal + yearsTotal) * 100) / 100;
}

export function createTermLocation(year, term) {
  return {
    type: 'term',
    year: Number(year),
    term: Number(term)
  };
}

export function createTransferLocation() {
  return {
    type: 'transfer'
  };
}

export function parseLocation(location) {
  if (!location || location === 'transfer') {
    return createTransferLocation();
  }
  if (typeof location === 'object' && !Array.isArray(location)) {
    if (location.type === 'term') {
      return createTermLocation(location.year, location.term);
    }
    if ('year' in location && 'term' in location) {
      return createTermLocation(location.year, location.term);
    }
    return createTransferLocation();
  }
  if (Array.isArray(location)) {
    return createTermLocation(location[0], location[1]);
  }
  if (typeof location === 'string' && location.includes(',')) {
    const [y, t] = location.split(',').map((s) => Number(s.trim()));
    return createTermLocation(y, t);
  }
  return createTransferLocation();
}

export function formatLocationKey(location) {
  const parsed = parseLocation(location);
  if (parsed.type === 'transfer') return 'transfer';
  return `${parsed.year},${parsed.term}`;
}

export function formatLocationLabel(location) {
  const parsed = parseLocation(location);
  if (parsed.type === 'transfer') {
    return 'Pre-College / Transfer Credits';
  }
  return `Year ${parsed.year + 1}, Term ${parsed.term + 1}`;
}

function isValidTermCoordinates(yRaw, tRaw) {
  if (
    typeof yRaw === 'boolean' ||
    typeof tRaw === 'boolean' ||
    yRaw === null ||
    tRaw === null ||
    yRaw === '' ||
    tRaw === ''
  ) {
    return false;
  }
  const y = Number(yRaw);
  const t = Number(tRaw);
  if (!Number.isInteger(y) || !Number.isInteger(t)) return false;
  return y >= 0 && y <= 3 && t >= 0 && t <= 2;
}

export function isValidLocation(location) {
  if (!location) return false;

  if (location === 'transfer') return true;

  if (typeof location === 'object') {
    if (Array.isArray(location)) {
      return location.length === 2 && isValidTermCoordinates(location[0], location[1]);
    }

    if (location.type === 'transfer') return true;

    if (location.type === 'term' || ('year' in location && 'term' in location)) {
      return isValidTermCoordinates(location.year, location.term);
    }

    return false;
  }

  if (typeof location === 'string' && location.includes(',')) {
    const parts = location.split(',');
    if (parts.length !== 2) return false;
    return isValidTermCoordinates(parts[0].trim(), parts[1].trim());
  }

  return false;
}

export function isTransferLocation(location) {
  return parseLocation(location).type === 'transfer';
}

export function removeCourseFromSchedule(schedule, code) {
  const normalized = migrateSchedule(schedule);
  const targetCode = code?.trim().toUpperCase();

  return {
    ...normalized,
    transferCourses: normalized.transferCourses.filter(
      (c) => c.code?.trim().toUpperCase() !== targetCode
    ),
    years: normalized.years.map((year) =>
      year.map((term) =>
        term.filter((c) => c.code?.trim().toUpperCase() !== targetCode)
      )
    )
  };
}

export function addCourseToSchedule(schedule, course, location) {
  const normalized = removeCourseFromSchedule(schedule, course.code);
  const loc = parseLocation(location);

  if (loc.type === 'transfer') {
    return {
      ...normalized,
      transferCourses: [...normalized.transferCourses, course]
    };
  }

  const newYears = normalized.years.map((year, yIdx) =>
    year.map((term, tIdx) => {
      if (yIdx === loc.year && tIdx === loc.term) {
        return [...term, course];
      }
      return [...term];
    })
  );

  return {
    ...normalized,
    years: newYears
  };
}

export function findCourseInSchedule(schedule, code) {
  if (!schedule || !code) return null;
  const targetCode = String(code).trim().toUpperCase();

  const transferCourse = (schedule.transferCourses || []).find(
    (c) => String(c?.code || '').trim().toUpperCase() === targetCode
  ) || (schedule.transferCourses || []).find(
    (c) => c?.satisfiesCourse && String(c.satisfiesCourse).trim().toUpperCase() === targetCode
  );
  if (transferCourse) {
    return {
      course: transferCourse,
      location: { type: 'transfer' },
      locationLabel: formatLocationLabel({ type: 'transfer' })
    };
  }

  const years = schedule.years || [];
  for (let y = 0; y < years.length; y++) {
    const terms = years[y] || [];
    for (let t = 0; t < terms.length; t++) {
      const course = terms[t].find(
        (c) => String(c?.code || '').trim().toUpperCase() === targetCode
      );
      if (course) {
        return {
          course,
          location: { type: 'term', year: y, term: t },
          locationLabel: formatLocationLabel({ type: 'term', year: y, term: t })
        };
      }
    }
  }

  return null;
}

export function moveCourseInSchedule(schedule, code, targetLocation) {
  const normalized = migrateSchedule(schedule);
  const found = findCourseInSchedule(normalized, code);
  if (!found) return normalized;

  return addCourseToSchedule(normalized, found.course, targetLocation);
}

export const SNAPSHOT_SCHEMA_VERSION = 2;

export function normalizeStudentName(studentName) {
  return typeof studentName === 'string' ? studentName.trim() : '';
}

/**
 * Create a portable Schedule Snapshot envelope with metadata and student attribution.
 */
export function createScheduleSnapshot(schedule, studentName = '') {
  const normalized = migrateSchedule(schedule);
  const cleanName = normalizeStudentName(studentName);

  return {
    schemaVersion: SNAPSHOT_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    studentName: cleanName || 'Student',
    transferCourses: normalized.transferCourses,
    years: normalized.years,
    degreePrograms: normalized.degreePrograms || [],
    degreeOverrides: normalized.degreeOverrides || []
  };
}

export function formatSnapshotOwner(studentName) {
  return normalizeStudentName(studentName) || 'Shared Schedule';
}

/**
 * Parse a Schedule Snapshot (or legacy schedule payload) into normalized schedule + metadata.
 */
export function parseScheduleSnapshot(data) {
  const isObject = data && typeof data === 'object' && !Array.isArray(data);
  const rawName = isObject ? normalizeStudentName(data.studentName) : '';

  return {
    schedule: migrateSchedule(data),
    studentName: rawName || null,
    schemaVersion: isObject && typeof data.schemaVersion === 'number' ? data.schemaVersion : null,
    exportedAt: isObject && typeof data.exportedAt === 'string' ? data.exportedAt : null
  };
}

export function toggleCourseWaiver(schedule, courseCode) {
  const normalized = migrateSchedule(schedule);
  if (!courseCode) return normalized;
  const cleanCode = String(courseCode).trim().toUpperCase();

  return {
    ...normalized,
    transferCourses: (normalized.transferCourses || []).map((c) =>
      String(c?.code || '').trim().toUpperCase() === cleanCode
        ? { ...c, isWaived: !c.isWaived }
        : c
    ),
    years: (normalized.years || []).map((year) =>
      year.map((term) =>
        term.map((c) =>
          String(c?.code || '').trim().toUpperCase() === cleanCode
            ? { ...c, isWaived: !c.isWaived }
            : c
        )
      )
    )
  };
}
