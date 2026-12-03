import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import App from '../App';
import * as scheduleApi from '../services/scheduleApi';
import { createEmptySchedule } from '../utils/scheduleMigration';

vi.mock('../services/scheduleApi', () => ({
  fetchCourses: vi.fn(),
  fetchPrograms: vi.fn(),
  addCourseToSchedule: vi.fn(),
  removeCourseFromSchedule: vi.fn(),
  moveCourseInSchedule: vi.fn()
}));

const MOCK_COURSES = [
  { id: 1, code: 'CS120', name: 'Intro to Python', credits: 1, prerequisites: [], corequisites: [], attributes: ['QR'] },
  { id: 2, code: 'CS220', name: 'Data Structures', credits: 1, prerequisites: [['CS120']], corequisites: [], attributes: [] },
  { id: 3, code: 'ENG200', name: 'Creative Writing', credits: 0.5, prerequisites: [], corequisites: [], attributes: ['HUM', 'WR'] },
  { id: 4, code: 'BIO105', name: 'Intro to Biology', credits: 1, prerequisites: [], corequisites: [], attributes: ['NS'] }
];

const MOCK_PROGRAMS = [
  {
    id: 'gened-core',
    name: 'General Education',
    type: 'gened',
    totalCreditsMin: 2,
    groups: [
      { id: 'gened-qr', name: 'Quantitative Reasoning', type: 'filter_credits', attributes: ['QR'], minCredits: 1.0 },
      { id: 'gened-ns', name: 'Natural Science', type: 'filter_credits', attributes: ['NS'], minCredits: 1.0 }
    ]
  },
  {
    id: 'cs-major',
    name: 'Computer Science',
    type: 'major',
    groups: [
      { id: 'cs-core', name: 'CS Core', type: 'all_of', courses: ['CS120', 'CS220'] }
    ]
  },
  {
    id: 'cs-minor',
    name: 'Computer Science Minor',
    type: 'minor',
    groups: [
      { id: 'cs-minor-core', name: 'Core', type: 'all_of', courses: ['CS120'] }
    ]
  }
];

describe('Degree Audit Header Summary & Drawer (Ticket #51)', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    scheduleApi.fetchCourses.mockResolvedValue(MOCK_COURSES);
    scheduleApi.fetchPrograms.mockResolvedValue(MOCK_PROGRAMS);
  });

  it('auto-selects default gened program on new schedule and renders header chip and drawer toggle', async () => {
    render(<App />);

    const chip = await screen.findByRole('button', { name: /General Education\s+0\/2/i });
    expect(chip).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Degree Audit/i })).toBeInTheDocument();

    await waitFor(() => {
      const saved = JSON.parse(localStorage.getItem('course_scheduler_data'));
      expect(saved.degreePrograms).toContain('gened-core');
    });
  });

  it('opens Degree Audit drawer when clicking a header program chip and allows toggling major/minor programs', async () => {
    const schedule = createEmptySchedule();
    schedule.years[0][0] = [MOCK_COURSES[0], MOCK_COURSES[1], MOCK_COURSES[3]]; // CS120 (QR), CS220, BIO105 (NS) -> 3 credits
    localStorage.setItem('course_scheduler_data', JSON.stringify(schedule));

    render(<App />);

    const genedChip = await screen.findByRole('button', { name: /General Education\s+2\/2/i });
    fireEvent.click(genedChip);

    expect(await screen.findByRole('complementary', { name: /Degree Audit/i })).toBeInTheDocument();
    expect(screen.getByText(/Remaining/i)).toBeInTheDocument();

    // gened-core selector chip should be locked (disabled)
    const genedToggle = screen.getByRole('button', { name: /^General Education$/i });
    expect(genedToggle).toBeDisabled();

    // Select Computer Science major -> all requirements met -> Graduation Ready
    const csMajorToggle = screen.getByRole('button', { name: /^Computer Science$/i });
    fireEvent.click(csMajorToggle);

    expect(await screen.findByText(/Graduation Ready/i)).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /Computer Science\s+1\/1/i }).length).toBeGreaterThanOrEqual(1);
  });

  it('supports inline + Course quick-add buttons on unmet Requirement Group items', async () => {
    scheduleApi.addCourseToSchedule.mockResolvedValue({
      ...createEmptySchedule(),
      degreePrograms: ['gened-core', 'cs-minor'],
      years: [[[MOCK_COURSES[0]], [], []], [[], [], []], [[], [], []], [[], [], []]]
    });

    render(<App />);

    await screen.findByRole('button', { name: /General Education\s+0\/2/i });
    fireEvent.click(screen.getByRole('button', { name: /Degree Audit/i }));
    fireEvent.click(screen.getByRole('button', { name: /^Computer Science Minor$/i }));

    const quickAddBtn = await screen.findByRole('button', { name: /\+\s*CS120/i });
    fireEvent.click(quickAddBtn);

    // Opens AddCourseDialog for CS120
    expect(await screen.findByRole('heading', { name: /Add Course to Schedule/i })).toBeInTheDocument();
    expect(screen.getByTestId('submit-add-course')).toBeInTheDocument();
  });

  it('provides a Needed for Degree filter toggle in AvailableCourses with open Requirement Group count', async () => {
    render(<App />);

    await screen.findByRole('button', { name: /General Education\s+0\/2/i });
    const filterBtn = await screen.findByRole('button', { name: /Needed for Degree \(2\)/i });
    expect(filterBtn).toBeInTheDocument();

    // Before filter: CS220 (no QR/NS attrs) is visible
    expect(screen.getByText('CS220')).toBeInTheDocument();

    fireEvent.click(filterBtn);

    // After filter: CS120 (QR) and BIO105 (NS) remain visible; CS220 and ENG200 (HUM/WR) are hidden
    expect(screen.getByText('CS120')).toBeInTheDocument();
    expect(screen.getByText('BIO105')).toBeInTheDocument();
    expect(screen.queryByText('CS220')).toBeNull();
    expect(screen.queryByText('ENG200')).toBeNull();
  });

  it('allows waiving and clearing a Requirement Group override in the Degree Audit drawer', async () => {
    render(<App />);

    await screen.findByRole('button', { name: /General Education\s+0\/2/i });
    fireEvent.click(screen.getByRole('button', { name: /Degree Audit/i }));

    const waiveBtn = await screen.findByRole('button', { name: /Waive Natural Science/i });
    fireEvent.click(waiveBtn);

    expect((await screen.findAllByRole('button', { name: /General Education\s+1\/2/i })).length).toBeGreaterThanOrEqual(1);
    const saved = JSON.parse(localStorage.getItem('course_scheduler_data'));
    expect(saved.degreeOverrides).toHaveLength(1);
    expect(saved.degreeOverrides[0]).toMatchObject({
      programId: 'gened-core',
      groupId: 'gened-ns',
      action: 'waive'
    });

    const removeBtn = screen.getByRole('button', { name: /Remove override for Natural Science/i });
    fireEvent.click(removeBtn);

    expect((await screen.findAllByRole('button', { name: /General Education\s+0\/2/i })).length).toBeGreaterThanOrEqual(1);
  });

  it('allows substituting an unarticulated Transfer Course into a Requirement Group', async () => {
    const schedule = createEmptySchedule();
    schedule.transferCourses = [
      { code: 'ELEC-101', name: 'Transfer Science', credits: 1, isTransfer: true, satisfiesCourse: null }
    ];
    localStorage.setItem('course_scheduler_data', JSON.stringify(schedule));

    render(<App />);

    await screen.findByRole('button', { name: /General Education\s+0\/2/i });
    fireEvent.click(screen.getByRole('button', { name: /Degree Audit/i }));

    const subSelect = await screen.findByLabelText(/Substitute course for Natural Science/i);
    fireEvent.change(subSelect, { target: { value: 'ELEC-101' } });

    expect((await screen.findAllByRole('button', { name: /General Education\s+1\/2/i })).length).toBeGreaterThanOrEqual(1);
    const saved = JSON.parse(localStorage.getItem('course_scheduler_data'));
    expect(saved.degreeOverrides[0]).toMatchObject({
      programId: 'gened-core',
      groupId: 'gened-ns',
      action: 'substitute',
      sourceCode: 'ELEC-101'
    });
  });
});
