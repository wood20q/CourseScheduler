import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import App from '../App';
import * as scheduleApi from '../services/scheduleApi';
import { createEmptySchedule } from '../utils/scheduleMigration';

vi.mock('../services/scheduleApi', () => ({
  fetchCourses: vi.fn(),
  fetchPrograms: vi.fn().mockResolvedValue([]),
  addCourseToSchedule: vi.fn(),
  removeCourseFromSchedule: vi.fn(),
  moveCourseInSchedule: vi.fn()
}));

function seedActiveSchedule() {
  const mySchedule = createEmptySchedule();
  mySchedule.years[0][0] = [
    { id: 1, code: 'CS120', name: 'Intro to Python', credits: 1, prerequisites: [], corequisites: [] }
  ];
  localStorage.setItem('course_scheduler_data', JSON.stringify(mySchedule));
  localStorage.setItem('course_scheduler_student_name', 'Alex Rivera');
}

async function openSnapshotReadOnly(payload, fileName) {
  fireEvent.click(screen.getByRole('button', { name: /import \/ export/i }));
  const fileInput = document.getElementById('scheduleFileInput');
  const file = new File([JSON.stringify(payload)], fileName, { type: 'application/json' });
  fireEvent.change(fileInput, { target: { files: [file] } });
  fireEvent.click(await screen.findByRole('button', { name: /view read-only/i }));
}

describe('App - Student Name & Read-Only Schedule Sharing', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    scheduleApi.fetchCourses.mockResolvedValue([
      { id: 1, code: 'CS120', name: 'Intro to Python', credits: 1, prerequisites: [], corequisites: [] },
      { id: 2, code: 'CS220', name: 'Data Structures', credits: 1, prerequisites: [['CS120']], corequisites: [] }
    ]);
  });

  it('allows editing Student Name and persists it to localStorage', async () => {
    render(<App />);

    const nameInput = await screen.findByLabelText(/student name/i);
    fireEvent.change(nameInput, { target: { value: 'Alex Rivera' } });

    expect(nameInput.value).toBe('Alex Rivera');
    expect(localStorage.getItem('course_scheduler_student_name')).toBe('Alex Rivera');
  });

  it('opens a Schedule Snapshot in Read-Only Mode without modifying localStorage, allows inspection, and exits cleanly', async () => {
    seedActiveSchedule();

    const sharedSchedule = createEmptySchedule();
    sharedSchedule.years[0][0] = [{ id: 2, code: 'CS220', name: 'Data Structures', credits: 1, prerequisites: [['CS120']], corequisites: [] }];
    const snapshot = {
      schemaVersion: 1,
      exportedAt: '2026-11-30T20:00:00.000Z',
      studentName: 'Jordan Lee',
      ...sharedSchedule
    };

    render(<App />);
    expect(await screen.findByText('CS120')).toBeInTheDocument();

    await openSnapshotReadOnly(snapshot, 'Jordan_Lee_Schedule.json');

    // Banner and shared schedule visible
    expect(screen.getByRole('status')).toHaveTextContent(/read-only/i);
    expect(screen.getByRole('status')).toHaveTextContent(/Jordan Lee/i);
    expect(screen.getByText('CS220')).toBeInTheDocument();

    // localStorage remains untouched
    const storedSchedule = JSON.parse(localStorage.getItem('course_scheduler_data'));
    expect(storedSchedule.years[0][0][0].code).toBe('CS120');
    expect(localStorage.getItem('course_scheduler_student_name')).toBe('Alex Rivera');

    // Inspection of unsatisfied requirement flag works, without waiver toggle
    const flagBtn = screen.getByRole('button', { name: /click to inspect requirement details/i });
    fireEvent.click(flagBtn);
    expect(screen.getByRole('dialog')).toHaveTextContent(/Requirement Audit/i);
    expect(screen.queryByRole('button', { name: /waive requirements/i })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /done/i }));

    // Mutations are disabled in read-only mode (no Add Course to Schedule button active)
    const addButtons = screen.queryAllByRole('button', { name: /add course to schedule/i });
    addButtons.forEach((btn) => expect(btn).toBeDisabled());

    // Exit Read-Only restores Alex's schedule
    fireEvent.click(screen.getByRole('button', { name: /exit read-only/i }));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.getByText('CS120')).toBeInTheDocument();
  });

  it('adopts a Schedule Snapshot from Read-Only Mode and falls back to Shared Schedule for legacy files without studentName', async () => {
    seedActiveSchedule();

    const legacyShared = createEmptySchedule();
    legacyShared.years[0][0] = [{ id: 2, code: 'CS220', name: 'Data Structures', credits: 1, prerequisites: [['CS120']], corequisites: [] }];

    render(<App />);
    expect(await screen.findByText('CS120')).toBeInTheDocument();

    await openSnapshotReadOnly(legacyShared, 'legacy.json');
    expect(screen.getByRole('status')).toHaveTextContent(/Shared Schedule/i);

    fireEvent.click(screen.getByRole('button', { name: /import as my schedule/i }));

    // Exits read-only mode, adopts CS220, and preserves recipient's Student Name for legacy snapshot
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.getByText('CS220')).toBeInTheDocument();
    expect(localStorage.getItem('course_scheduler_student_name')).toBe('Alex Rivera');
    const storedSchedule = JSON.parse(localStorage.getItem('course_scheduler_data'));
    expect(storedSchedule.years[0][0][0].code).toBe('CS220');
  });

  it('evaluates Schedule Snapshot v2 Degree Audit in Read-Only Mode, keeps overrides inspectable, disables edits, and warns on unknown programs', async () => {
    scheduleApi.fetchPrograms.mockResolvedValue([
      {
        id: 'gened-core',
        name: 'General Education',
        type: 'gened',
        totalCreditsMin: 1,
        groups: []
      },
      {
        id: 'cs-major',
        name: 'Computer Science',
        type: 'major',
        groups: [
          { id: 'cs-core', name: 'CS Core', type: 'all_of', courses: ['CS120', 'CS220'] }
        ]
      }
    ]);

    seedActiveSchedule();

    const sharedSchedule = createEmptySchedule();
    sharedSchedule.years[0][0] = [
      { id: 1, code: 'CS120', name: 'Intro to Python', credits: 1, prerequisites: [], corequisites: [] }
    ];
    const snapshot = {
      schemaVersion: 2,
      exportedAt: '2026-12-01T10:00:00.000Z',
      studentName: 'Jordan Lee',
      ...sharedSchedule,
      degreePrograms: ['cs-major', 'unknown-degree'],
      degreeOverrides: [
        { id: 'ov-1', programId: 'cs-major', groupId: 'cs-core', action: 'waive', targetCode: 'CS220', note: 'Advisor exemption' }
      ]
    };

    render(<App />);
    expect(await screen.findByText('CS120')).toBeInTheDocument();

    await openSnapshotReadOnly(snapshot, 'Jordan_v2.json');

    fireEvent.click(screen.getByRole('button', { name: /Degree Audit/i }));

    expect(await screen.findByText(/Unknown Degree Program ID\(s\): unknown-degree/i)).toBeInTheDocument();
    expect(screen.getByText(/Remaining/i)).toBeInTheDocument();
    expect(screen.getByText(/Waived \(CS220\): Advisor exemption/i)).toBeInTheDocument();

    // Editing controls are disabled/absent in Read-Only Mode
    expect(screen.queryByRole('button', { name: /Remove override/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Waive /i })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Computer Science$/i })).toBeDisabled();

    // localStorage remains untouched
    const storedSchedule = JSON.parse(localStorage.getItem('course_scheduler_data'));
    expect(storedSchedule.degreePrograms).toEqual(['gened-core']);
    expect(storedSchedule.degreeOverrides).toEqual([]);
  });
});
