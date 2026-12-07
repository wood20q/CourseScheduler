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
};

export const FALLBACK_COLORS = [
  { color: '#f5c2e7', rgb: '245, 194, 231' },
  { color: '#f9e2af', rgb: '249, 226, 175' },
  { color: '#b4befe', rgb: '180, 190, 254' },
];

/**
 * Resolves Catppuccin Mocha colors and display labels for a Degree Program,
 * falling back deterministically for custom or newly added programs.
 */
export function getProgramMeta(program) {
  if (!program) {
    return {
      abbr: 'PRG',
      shortName: 'Program',
      color: '#89b4fa',
      rgb: '137, 180, 250',
      typeLabel: 'Program',
    };
  }
  if (PROGRAM_META[program.id]) {
    return PROGRAM_META[program.id];
  }
  const words = String(program.name || program.id || 'PRG').trim().split(/\s+/);
  const initials = words.map((w) => w[0]).join('').toUpperCase().slice(0, 3) || 'PRG';
  const abbr = program.type === 'minor' ? `${initials}-m` : initials;
  const fallback = FALLBACK_COLORS[Math.abs(String(program.id ?? '').length) % FALLBACK_COLORS.length];
  const typeLabel = program.type === 'gened' ? 'GenEd' : program.type === 'minor' ? 'Minor' : 'Major';
  return {
    abbr,
    shortName: program.name || program.id,
    color: fallback.color,
    rgb: fallback.rgb,
    typeLabel,
  };
}

export function formatBadgeGroups(badge) {
  return (badge?.groups || [])
    .map((g) => (g.isSubstitution ? `${g.groupName} (via substitution)` : g.groupName))
    .join(', ');
}

/**
 * Builds structured display parts and full accessible text for a Requirement Satisfaction Badge.
 */
export function getBadgeSummary(badge, context = 'catalog') {
  const prefix = context === 'catalog' ? 'Eligible for' : 'Satisfies';
  const programName = badge?.programName || 'Program';
  const typeLabel = badge?.meta?.typeLabel || 'Program';
  const groupsText = formatBadgeGroups(badge);
  const label = groupsText
    ? `${prefix} ${programName} (${typeLabel}): ${groupsText}`
    : `${prefix} ${programName} (${typeLabel})`;
  return { prefix, programName, typeLabel, groupsText, label };
}

/**
 * Formats an accessible label describing a Requirement Satisfaction Badge match.
 */
export function formatBadgeAriaLabel(badge, context = 'catalog') {
  return getBadgeSummary(badge, context).label;
}

/**
 * Formats an accessible label summarizing hidden overflow programs on compact Term cards.
 */
export function formatOverflowBadgeAriaLabel(overflowBadges = []) {
  const count = overflowBadges.length;
  const details = overflowBadges
    .map((badge) => {
      const { programName, typeLabel, groupsText } = getBadgeSummary(badge);
      return groupsText
        ? `${programName} (${typeLabel}: ${groupsText})`
        : `${programName} (${typeLabel})`;
    })
    .join('; ');
  const noun = count === 1 ? 'program' : 'programs';
  return details
    ? `${count} more matching ${noun}: ${details}`
    : `${count} more matching ${noun}`;
}
