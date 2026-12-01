import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import App from '../App';
import * as scheduleApi from '../services/scheduleApi';
import { createEmptySchedule } from '../utils/scheduleMigration';

vi.mock('../services/scheduleApi', () => ({
  fetchCourses: vi.fn(),
  addCourseToSchedule: vi.fn(),
  removeCourseFromSchedule: vi.fn(),
  moveCourseInSchedule: vi.fn()
}));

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
    const mySchedule = createEmptySchedule();
    mySchedule.years[0][0] = [{ id: 1, code: 'CS120', name: 'Intro to Python', credits: 1, prerequisites: [], corequisites: [] }];
    localStorage.setItem('course_scheduler_data', JSON.stringify(mySchedule));
    localStorage.setItem('course_scheduler_student_name', 'Alex Rivera');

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

    fireEvent.click(screen.getByRole('button', { name: /import \/ export/i }));
    const fileInput = document.getElementById('scheduleFileInput');
    const file = new File([JSON.stringify(snapshot)], 'Jordan_Lee_Schedule.json', { type: 'application/json' });
    fireEvent.change(fileInput, { target: { files: [file] } });

    fireEvent.click(await screen.findByRole('button', { name: /view read-only/i }));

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
    const mySchedule = createEmptySchedule();
    mySchedule.years[0][0] = [{ id: 1, code: 'CS120', name: 'Intro to Python', credits: 1, prerequisites: [], corequisites: [] }];
    localStorage.setItem('course_scheduler_data', JSON.stringify(mySchedule));
    localStorage.setItem('course_scheduler_student_name', 'Alex Rivera');

    const legacyShared = createEmptySchedule();
    legacyShared.years[0][0] = [{ id: 2, code: 'CS220', name: 'Data Structures', credits: 1, prerequisites: [['CS120']], corequisites: [] }];

    render(<App />);
    expect(await screen.findByText('CS120')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /import \/ export/i }));
    const fileInput = document.getElementById('scheduleFileInput');
    const file = new File([JSON.stringify(legacyShared)], 'legacy.json', { type: 'application/json' });
    fireEvent.change(fileInput, { target: { files: [file] } });

    fireEvent.click(await screen.findByRole('button', { name: /view read-only/i }));
    expect(screen.getByRole('status')).toHaveTextContent(/Shared Schedule/i);

    fireEvent.click(screen.getByRole('button', { name: /import as my schedule/i }));

    // Exits read-only mode, adopts CS220, and preserves recipient's Student Name for legacy snapshot
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.getByText('CS220')).toBeInTheDocument();
    expect(localStorage.getItem('course_scheduler_student_name')).toBe('Alex Rivera');
    const storedSchedule = JSON.parse(localStorage.getItem('course_scheduler_data'));
    expect(storedSchedule.years[0][0][0].code).toBe('CS220');
  });
});
