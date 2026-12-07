import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import App from '../App';
import CourseCard from '../components/CourseCard';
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
  { id: 3, code: 'MATH101', name: 'Calculus I', credits: 1, prerequisites: [], corequisites: [], attributes: ['QR'] },
  { id: 4, code: 'ENG200', name: 'Creative Writing', credits: 0.5, prerequisites: [], corequisites: [], attributes: ['HUM', 'WR'] },
];

const MOCK_PROGRAMS = [
  {
    id: 'gened-core',
    name: 'General Education',
    type: 'gened',
    totalCreditsMin: 4,
    groups: [
      { id: 'gened-qr', name: 'Quantitative Reasoning', type: 'filter_credits', attributes: ['QR'], minCredits: 1.0 },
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
];

describe('Static Catalog Requirement Satisfaction Badges (Ticket #63)', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    scheduleApi.fetchCourses.mockResolvedValue(MOCK_COURSES);
    scheduleApi.fetchPrograms.mockResolvedValue(MOCK_PROGRAMS);
  });

  it('renders all matching selected Degree Program badges as button pills with shortName and descriptive aria-label without +N truncation', async () => {
    const schedule = createEmptySchedule();
    // All 3 programs selected + MATH101 already scheduled (so gened-qr is already satisfied!)
    schedule.degreePrograms = ['gened-core', 'cs-major', 'cs-minor'];
    schedule.years[0][0] = [MOCK_COURSES[2]];
    localStorage.setItem('course_scheduler_data', JSON.stringify(schedule));

    render(<App />);

    const cs120Heading = await screen.findByRole('heading', { name: 'CS120' });
    const cs120Card = cs120Heading.closest('.course');
    expect(cs120Card).not.toBeNull();

    // All 3 matching programs render as <button type="button"> pills with shortName labels (no +N)
    const genedPill = await within(cs120Card).findByRole('button', {
      name: 'Eligible for General Education (GenEd): Quantitative Reasoning',
    });
    const csMajorPill = within(cs120Card).getByRole('button', {
      name: 'Eligible for Computer Science (Major): CS Core',
    });
    const csMinorPill = within(cs120Card).getByRole('button', {
      name: 'Eligible for Computer Science Minor (Minor): Minor Core',
    });

    expect(genedPill).toHaveAttribute('type', 'button');
    expect(genedPill).toHaveTextContent('GenEd');
    expect(csMajorPill).toHaveTextContent('CS Major');
    expect(csMinorPill).toHaveTextContent('CS Minor');
    expect(within(cs120Card).queryByText(/^\+\d+$/)).toBeNull();

    // ENG200 only matches total_credits / totalCreditsMin, so it must show zero program badges
    const eng200Card = screen.getByRole('heading', { name: 'ENG200' }).closest('.course');
    expect(within(eng200Card).queryByRole('button', { name: /Eligible for/i })).toBeNull();
  });

  it('updates catalog badges when selected Degree Programs change and safely ignores unknown or unloaded program IDs', async () => {
    const schedule = createEmptySchedule();
    schedule.degreePrograms = ['gened-core', 'unknown-program-id'];
    localStorage.setItem('course_scheduler_data', JSON.stringify(schedule));

    render(<App />);

    const cs220Heading = await screen.findByRole('heading', { name: 'CS220' });
    const cs220Card = cs220Heading.closest('.course');

    // Initially only gened-core (valid) is active; CS220 does not match gened-qr, unknown ID is ignored
    expect(within(cs220Card).queryByRole('button', { name: /Eligible for/i })).toBeNull();

    // Toggle Computer Science major on in Degree Audit drawer
    fireEvent.click(screen.getByRole('button', { name: /Degree Audit/i }));
    fireEvent.click(await screen.findByRole('button', { name: /^Computer Science$/i }));

    // CS220 catalog card now displays CS Major badge
    const csMajorPill = within(cs220Card).getByRole('button', {
      name: 'Eligible for Computer Science (Major): CS Core',
    });
    expect(csMajorPill).toHaveTextContent('CS Major');
  });

  it('handles delayed/unloaded programs catalog gracefully without crashing', async () => {
    scheduleApi.fetchPrograms.mockRejectedValueOnce(new Error('Programs temporarily unavailable'));

    const schedule = createEmptySchedule();
    schedule.degreePrograms = ['gened-core', 'cs-major'];
    localStorage.setItem('course_scheduler_data', JSON.stringify(schedule));

    render(<App />);

    // Catalog courses render while programs failed to load, with no badges and no errors thrown
    const cs120Heading = await screen.findByRole('heading', { name: 'CS120' });
    const cs120Card = cs120Heading.closest('.course');
    expect(within(cs120Card).queryByRole('button', { name: /Eligible for/i })).toBeNull();

    // Retry loads programs catalog -> badges appear
    scheduleApi.fetchPrograms.mockResolvedValueOnce(MOCK_PROGRAMS);
    fireEvent.click(screen.getByRole('button', { name: /Retry/i }));

    const refreshedCs120Card = (await screen.findByRole('heading', { name: 'CS120' })).closest('.course');
    expect(
      await within(refreshedCs120Card).findByRole('button', {
        name: 'Eligible for Computer Science (Major): CS Core',
      })
    ).toBeInTheDocument();
  });

  it('stops event propagation when clicking a badge pill so card click or add-course selection is not triggered', async () => {
    const schedule = createEmptySchedule();
    schedule.degreePrograms = ['gened-core', 'cs-major'];
    localStorage.setItem('course_scheduler_data', JSON.stringify(schedule));

    render(<App />);

    const cs120Heading = await screen.findByRole('heading', { name: 'CS120' });
    const cs120Card = cs120Heading.closest('.course');
    const pill = await within(cs120Card).findByRole('button', {
      name: 'Eligible for Computer Science (Major): CS Core',
    });

    fireEvent.click(pill);
    expect(screen.queryByRole('heading', { name: /Add Course to Schedule/i })).toBeNull();

    // Also verify stopPropagation when CourseCard has an ancestor/card onClick handler
    const onClickCourse = vi.fn();
    const onSelectCourse = vi.fn();
    const { container } = render(
      <CourseCard
        course={MOCK_COURSES[0]}
        onClickCourse={onClickCourse}
        onSelectCourse={onSelectCourse}
        degreeBadges={[
          {
            programId: 'cs-major',
            programName: 'Computer Science',
            programType: 'major',
            meta: { abbr: 'CS', shortName: 'CS Major', color: '#cba6f7', rgb: '203, 166, 247', typeLabel: 'Major' },
            groups: [{ groupId: 'cs-core', groupName: 'CS Core', groupType: 'all_of' }],
          },
        ]}
      />
    );

    const standalonePill = within(container).getByRole('button', {
      name: 'Eligible for Computer Science (Major): CS Core',
    });
    fireEvent.click(standalonePill);
    expect(onClickCourse).not.toHaveBeenCalled();
    expect(onSelectCourse).not.toHaveBeenCalled();
  });
});
