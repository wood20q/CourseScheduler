import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import App from '../App';
import * as scheduleApi from '../services/scheduleApi';
import { createEmptySchedule } from '../utils/scheduleMigration';

vi.mock('../services/scheduleApi', () => ({
  fetchCourses: vi.fn(),
  fetchPrograms: vi.fn(),
  addCourseToSchedule: vi.fn(),
  removeCourseFromSchedule: vi.fn(),
  moveCourseInSchedule: vi.fn(),
}));

const MOCK_COURSES = [
  { id: 1, code: 'CS120', name: 'Intro to Python', credits: 1, prerequisites: [], corequisites: [], attributes: ['QR'] },
  { id: 2, code: 'CS220', name: 'Data Structures', credits: 1, prerequisites: [['CS120']], corequisites: [], attributes: [] },
  { id: 3, code: 'BIO105', name: 'Intro to Biology', credits: 1, prerequisites: [], corequisites: [], attributes: ['NS'] },
  { id: 4, code: 'MATH101', name: 'Calculus I', credits: 1, prerequisites: [], corequisites: [], attributes: ['QR'] },
  { id: 5, code: 'ENG200', name: 'Creative Writing', credits: 0.5, prerequisites: [], corequisites: [], attributes: ['HUM', 'WR'] },
];

const MOCK_PROGRAMS = [
  {
    id: 'gened-core',
    name: 'General Education',
    type: 'gened',
    totalCreditsMin: 4,
    groups: [
      { id: 'gened-qr', name: 'Quantitative Reasoning', type: 'filter_credits', attributes: ['QR'], minCredits: 1.0 },
      { id: 'gened-ns', name: 'Natural Science', type: 'filter_credits', attributes: ['NS'], minCredits: 1.0 },
      { id: 'gened-total', name: 'Overall Credits', type: 'total_credits', minCredits: 4 },
    ],
  },
  {
    id: 'cs-major',
    name: 'Computer Science',
    type: 'major',
    groups: [
      { id: 'cs-core', name: 'CS Core', type: 'all_of', courses: ['CS120', 'CS220'] },
    ],
  },
  {
    id: 'cs-minor',
    name: 'Computer Science Minor',
    type: 'minor',
    groups: [
      { id: 'cs-minor-core', name: 'Minor Core', type: 'all_of', courses: ['CS120'] },
    ],
  },
  {
    id: 'math-minor',
    name: 'Mathematics Minor',
    type: 'minor',
    groups: [
      { id: 'math-minor-core', name: 'Math Minor Core', type: 'all_of', courses: ['MATH101'] },
    ],
  },
];

function getSidebar(container) {
  return container.querySelector('.availableCourses');
}

describe('Degree Program Filter Chips in AvailableCourses (Ticket #65)', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    scheduleApi.fetchCourses.mockResolvedValue(MOCK_COURSES);
    scheduleApi.fetchPrograms.mockResolvedValue(MOCK_PROGRAMS);
  });

  it('hides the program filter chip bar when <= 1 Degree Program is selected and renders color-coded chips in order when >= 2 are selected', async () => {
    const schedule = createEmptySchedule();
    schedule.degreePrograms = ['gened-core'];
    localStorage.setItem('course_scheduler_data', JSON.stringify(schedule));

    const { container } = render(<App />);
    await screen.findByRole('heading', { name: 'CS120' });

    const sidebar = getSidebar(container);
    expect(within(sidebar).queryByRole('group', { name: /Filter by Degree Program/i })).toBeNull();

    // Add a second program via DegreeAuditDrawer -> chip bar appears in selected order
    fireEvent.click(screen.getByRole('button', { name: /Degree Audit/i }));
    fireEvent.click(await screen.findByRole('button', { name: /^Computer Science$/i }));

    const chipBar = await within(sidebar).findByRole('group', { name: /Filter by Degree Program/i });
    const chips = within(chipBar).getAllByRole('button');
    expect(chips.map((c) => c.textContent)).toEqual(['GenEd', 'CS Major']);
    chips.forEach((chip) => expect(chip).toHaveAttribute('aria-pressed', 'false'));
    expect(chips[0].style.getPropertyValue('--chip-color')).toBe('#89dceb');
    expect(chips[1].style.getPropertyValue('--chip-color')).toBe('#cba6f7');
  });

  it('combines active program chips with multi-select OR and AND against the search box', async () => {
    const schedule = createEmptySchedule();
    schedule.degreePrograms = ['gened-core', 'cs-major', 'math-minor'];
    localStorage.setItem('course_scheduler_data', JSON.stringify(schedule));

    const { container } = render(<App />);
    await screen.findByRole('heading', { name: 'CS120' });
    const sidebar = getSidebar(container);
    const chipBar = await within(sidebar).findByRole('group', { name: /Filter by Degree Program/i });

    // No active chips -> all 5 unplaced courses visible
    expect(within(sidebar).getByRole('heading', { name: 'ENG200' })).toBeInTheDocument();

    // Activate CS Major -> only CS120, CS220
    const csMajorChip = within(chipBar).getByRole('button', { name: 'CS Major' });
    fireEvent.click(csMajorChip);
    expect(csMajorChip).toHaveAttribute('aria-pressed', 'true');
    expect(within(sidebar).getByRole('heading', { name: 'CS120' })).toBeInTheDocument();
    expect(within(sidebar).getByRole('heading', { name: 'CS220' })).toBeInTheDocument();
    expect(within(sidebar).queryByRole('heading', { name: 'MATH101' })).toBeNull();
    expect(within(sidebar).queryByRole('heading', { name: 'BIO105' })).toBeNull();
    expect(within(sidebar).queryByRole('heading', { name: 'ENG200' })).toBeNull();

    // Also activate Math Min -> OR union shows CS120, CS220, MATH101
    const mathChip = within(chipBar).getByRole('button', { name: 'Math Min' });
    fireEvent.click(mathChip);
    expect(mathChip).toHaveAttribute('aria-pressed', 'true');
    expect(within(sidebar).getByRole('heading', { name: 'CS120' })).toBeInTheDocument();
    expect(within(sidebar).getByRole('heading', { name: 'CS220' })).toBeInTheDocument();
    expect(within(sidebar).getByRole('heading', { name: 'MATH101' })).toBeInTheDocument();
    expect(within(sidebar).queryByRole('heading', { name: 'BIO105' })).toBeNull();

    // AND with search box: "Calc" narrows to MATH101 only
    fireEvent.change(within(sidebar).getByLabelText(/Search courses/i), { target: { value: 'Calc' } });
    expect(within(sidebar).getByRole('heading', { name: 'MATH101' })).toBeInTheDocument();
    expect(within(sidebar).queryByRole('heading', { name: 'CS120' })).toBeNull();
    expect(within(sidebar).queryByRole('heading', { name: 'CS220' })).toBeNull();
  });

  it('narrows Needed for Degree strictly to courses still needed by at least one active program chip', async () => {
    const schedule = createEmptySchedule();
    schedule.degreePrograms = ['gened-core', 'cs-major', 'cs-minor'];
    // Waive cs-minor-core CS120 so cs-minor needs NOTHING, while gened-core & cs-major still need CS120
    schedule.degreeOverrides = [
      { id: 'ov-1', programId: 'cs-minor', groupId: 'cs-minor-core', action: 'waive', targetCode: 'CS120' },
    ];
    localStorage.setItem('course_scheduler_data', JSON.stringify(schedule));

    const { container } = render(<App />);
    await screen.findByRole('heading', { name: 'CS120' });
    const sidebar = getSidebar(container);
    const chipBar = await within(sidebar).findByRole('group', { name: /Filter by Degree Program/i });

    // Enable Needed for Degree
    fireEvent.click(within(sidebar).getByRole('button', { name: /Needed for Degree/i }));
    expect(within(sidebar).getByRole('heading', { name: 'CS120' })).toBeInTheDocument();
    expect(within(sidebar).getByRole('heading', { name: 'BIO105' })).toBeInTheDocument();

    // Activate CS Minor chip -> CS120 is eligible for CS Minor, and still needed for GenEd/CS Major,
    // but NOT needed for CS Minor -> CS120 must NOT be shown!
    const csMinorChip = within(chipBar).getByRole('button', { name: 'CS Minor' });
    fireEvent.click(csMinorChip);
    expect(within(sidebar).queryByRole('heading', { name: 'CS120' })).toBeNull();
    expect(within(sidebar).queryByRole('heading', { name: 'BIO105' })).toBeNull();

    // Also activate CS Major -> OR across active chips shows CS120 and CS220 (needed for CS Major)
    fireEvent.click(within(chipBar).getByRole('button', { name: 'CS Major' }));
    expect(within(sidebar).getByRole('heading', { name: 'CS120' })).toBeInTheDocument();
    expect(within(sidebar).getByRole('heading', { name: 'CS220' })).toBeInTheDocument();
    expect(within(sidebar).queryByRole('heading', { name: 'BIO105' })).toBeNull();
  });

  it('prunes removed program filter chips on drawer toggle, schedule reset, and snapshot switches while keeping filtering enabled in read-only mode', async () => {
    const schedule = createEmptySchedule();
    schedule.degreePrograms = ['gened-core', 'cs-major', 'math-minor'];
    schedule.years[0][0] = [MOCK_COURSES[4]];
    localStorage.setItem('course_scheduler_data', JSON.stringify(schedule));

    const { container } = render(<App />);
    await screen.findByRole('heading', { name: 'CS120' });
    const sidebar = getSidebar(container);
    const chipBar = await within(sidebar).findByRole('group', { name: /Filter by Degree Program/i });

    // Activate CS Major chip
    fireEvent.click(within(chipBar).getByRole('button', { name: 'CS Major' }));
    expect(within(sidebar).queryByRole('heading', { name: 'BIO105' })).toBeNull();

    // 1) Toggle CS Major off in DegreeAuditDrawer -> chip is pruned and BIO105 reappears (no active filters left)
    fireEvent.click(screen.getByRole('button', { name: /Degree Audit/i }));
    fireEvent.click(await screen.findByRole('button', { name: /^Computer Science$/i }));
    expect(within(sidebar).queryByRole('button', { name: 'CS Major' })).toBeNull();
    expect(within(sidebar).getByRole('heading', { name: 'BIO105' })).toBeInTheDocument();

    // Re-enable CS Major in drawer -> chip must remain inactive (not ghost-resurfaced)
    fireEvent.click(screen.getByRole('button', { name: /^Computer Science$/i }));
    expect(within(sidebar).getByRole('button', { name: 'CS Major' })).toHaveAttribute('aria-pressed', 'false');

    // Activate Math Min, then open a read-only Schedule Snapshot with ['gened-core', 'cs-minor']
    fireEvent.click(within(sidebar).getByRole('button', { name: 'Math Min' }));
    expect(within(sidebar).queryByRole('heading', { name: 'CS220' })).toBeNull();

    const snapshot = {
      schemaVersion: 2,
      exportedAt: '2026-12-01T10:00:00.000Z',
      studentName: 'Jordan Lee',
      ...createEmptySchedule(),
      degreePrograms: ['gened-core', 'cs-minor'],
    };
    fireEvent.click(screen.getByRole('button', { name: /import \/ export/i }));
    const fileInput = document.getElementById('scheduleFileInput');
    const file = new File([JSON.stringify(snapshot)], 'Jordan.json', { type: 'application/json' });
    fireEvent.change(fileInput, { target: { files: [file] } });
    fireEvent.click(await screen.findByRole('button', { name: /view read-only/i }));

    // In read-only snapshot mode: Math Min pruned, GenEd + CS Minor chips available and clickable
    const roChipBar = within(sidebar).getByRole('group', { name: /Filter by Degree Program/i });
    expect(within(roChipBar).queryByRole('button', { name: 'Math Min' })).toBeNull();
    const roCsMinor = within(roChipBar).getByRole('button', { name: 'CS Minor' });
    expect(roCsMinor).toBeEnabled();
    fireEvent.click(roCsMinor);
    expect(roCsMinor).toHaveAttribute('aria-pressed', 'true');
    expect(within(sidebar).getByRole('heading', { name: 'CS120' })).toBeInTheDocument();
    expect(within(sidebar).queryByRole('heading', { name: 'CS220' })).toBeNull();

    // Exit Read-Only -> back to ['gened-core', 'cs-major', 'math-minor']; CS Minor pruned
    fireEvent.click(screen.getByRole('button', { name: /exit read-only/i }));
    expect(within(sidebar).queryByRole('button', { name: 'CS Minor' })).toBeNull();
    expect(within(sidebar).getByRole('heading', { name: 'CS220' })).toBeInTheDocument();

    // Activate Math Min again, then Clear Entire Schedule -> degreePrograms resets to ['gened-core'], chip bar hides
    fireEvent.click(within(sidebar).getByRole('button', { name: 'Math Min' }));
    fireEvent.click(screen.getByRole('button', { name: /import \/ export/i }));
    fireEvent.click(screen.getByRole('button', { name: /clear entire schedule/i }));
    fireEvent.click(screen.getByRole('button', { name: /yes, clear schedule/i }));
    expect(within(sidebar).queryByRole('group', { name: /Filter by Degree Program/i })).toBeNull();
    expect(within(sidebar).getByRole('heading', { name: 'CS220' })).toBeInTheDocument();
  });

  it('displays "No courses match current filters" with a "Clear filters" action that resets search, Needed for Degree, and program chips', async () => {
    const schedule = createEmptySchedule();
    schedule.degreePrograms = ['gened-core', 'cs-major'];
    localStorage.setItem('course_scheduler_data', JSON.stringify(schedule));

    const { container } = render(<App />);
    await screen.findByRole('heading', { name: 'CS120' });
    const sidebar = getSidebar(container);
    const chipBar = await within(sidebar).findByRole('group', { name: /Filter by Degree Program/i });

    const csMajorChip = within(chipBar).getByRole('button', { name: 'CS Major' });
    const neededBtn = within(sidebar).getByRole('button', { name: /Needed for Degree/i });
    const searchBox = within(sidebar).getByLabelText(/Search courses/i);

    fireEvent.click(csMajorChip);
    fireEvent.click(neededBtn);
    fireEvent.change(searchBox, { target: { value: 'Biology' } });

    expect(within(sidebar).getByText('No courses match current filters')).toBeInTheDocument();
    const clearFiltersBtn = within(sidebar).getByRole('button', { name: 'Clear filters' });
    fireEvent.click(clearFiltersBtn);

    expect(searchBox.value).toBe('');
    expect(neededBtn).toHaveAttribute('aria-pressed', 'false');
    expect(csMajorChip).toHaveAttribute('aria-pressed', 'false');
    expect(within(sidebar).getByRole('heading', { name: 'CS120' })).toBeInTheDocument();
    expect(within(sidebar).getByRole('heading', { name: 'BIO105' })).toBeInTheDocument();
    expect(within(sidebar).getByRole('heading', { name: 'ENG200' })).toBeInTheDocument();
  });
});
