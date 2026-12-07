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
  { id: 3, code: 'CS240', name: 'Cybersecurity', credits: 1, prerequisites: [], corequisites: [], attributes: ['QR'] },
  { id: 4, code: 'MATH101', name: 'Calculus I', credits: 1, prerequisites: [], corequisites: [], attributes: ['QR'] },
  { id: 5, code: 'ENG200', name: 'Creative Writing', credits: 0.5, prerequisites: [], corequisites: [], attributes: ['HUM', 'WR'] },
  { id: 6, code: 'BIO105', name: 'Intro to Biology', credits: 1, prerequisites: [], corequisites: [], attributes: ['NS'] },
];

const MOCK_PROGRAMS = [
  {
    id: 'gened-core',
    name: 'General Education',
    type: 'gened',
    totalCreditsMin: 4,
    groups: [
      { id: 'gened-qr', name: 'Quantitative Reasoning', type: 'filter_credits', attributes: ['QR'], minCredits: 2.0 },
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
      { id: 'cs-elec', name: 'CS Electives', type: 'pick_from', courses: ['CS240'], minCourses: 1 },
    ],
  },
  {
    id: 'cs-minor',
    name: 'Computer Science Minor',
    type: 'minor',
    groups: [
      { id: 'cs-minor-core', name: 'Minor Core', type: 'all_of', courses: ['CS120', 'CS220'] },
    ],
  },
];

describe('Schedule Degree Audit Requirement Satisfaction Badges (Ticket #64)', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    scheduleApi.fetchCourses.mockResolvedValue(MOCK_COURSES);
    scheduleApi.fetchPrograms.mockResolvedValue(MOCK_PROGRAMS);
  });

  it('renders Term cards with Variant E inline abbr pills (max 2) + +N overflow, aria-hidden right-edge color rail, stopPropagation, and Unsatisfied Requirement Flag coexistence', async () => {
    const schedule = createEmptySchedule();
    schedule.degreePrograms = ['gened-core', 'cs-major', 'cs-minor'];
    // Term 1 (years[0][0]): CS120 matches 3 programs (GE, CS, CS-m -> +1 overflow);
    // CS220 in same term (prereq CS120 not in earlier term -> Unsatisfied Requirement Flag) matches 2 programs (CS, CS-m).
    schedule.years[0][0] = [
      MOCK_COURSES[0],
      MOCK_COURSES[1],
    ];
    localStorage.setItem('course_scheduler_data', JSON.stringify(schedule));

    const { container } = render(<App />);

    const scheduleArea = container.querySelector('.scheduleArea');
    const cs120Heading = await within(scheduleArea).findByRole('heading', { name: 'CS120' });
    const cs120Card = cs120Heading.closest('.course');
    expect(cs120Card).not.toBeNull();

    // Up to 2 abbreviated pills (GE, CS) + +1 overflow pill
    const gePill = await within(cs120Card).findByRole('button', {
      name: 'Satisfies General Education (GenEd): Quantitative Reasoning',
    });
    const csPill = within(cs120Card).getByRole('button', {
      name: 'Satisfies Computer Science (Major): CS Core',
    });
    const overflowPill = within(cs120Card).getByRole('button', {
      name: /1 more matching program: Computer Science Minor \(Minor: Minor Core\)/i,
    });

    expect(gePill).toHaveAttribute('type', 'button');
    expect(gePill).toHaveTextContent('GE');
    expect(csPill).toHaveAttribute('type', 'button');
    expect(csPill).toHaveTextContent('CS');
    expect(overflowPill).toHaveAttribute('type', 'button');
    expect(overflowPill).toHaveTextContent('+1');
    expect(within(cs120Card).queryByText('CS-m')).toBeNull();

    // Right-edge color rail covers all 3 matched programs and is aria-hidden="true"
    const rail = cs120Card.querySelector('.degree-badge-rail');
    expect(rail).not.toBeNull();
    expect(rail).toHaveAttribute('aria-hidden', 'true');
    expect(rail.querySelectorAll('.degree-badge-rail-seg')).toHaveLength(3);

    // Clicking badge pill or +1 does NOT open ManageCourseDialog
    fireEvent.click(gePill);
    expect(screen.queryByRole('heading', { name: /Manage Course/i })).toBeNull();
    fireEvent.click(overflowPill);
    expect(screen.queryByRole('heading', { name: /Manage Course/i })).toBeNull();

    // CS220 retains Unsatisfied Requirement Flag alongside its 2 Degree Program badges
    const cs220Card = within(scheduleArea).getByRole('heading', { name: 'CS220' }).closest('.course');
    expect(cs220Card).toHaveClass('has-unsatisfied-req');
    expect(cs220Card).toHaveClass('has-degree-badges');
    expect(within(cs220Card).getByRole('button', { name: /Missing Req/i })).toBeInTheDocument();
    expect(within(cs220Card).getByRole('button', { name: 'Satisfies Computer Science (Major): CS Core' })).toHaveTextContent('CS');
    expect(within(cs220Card).getByRole('button', { name: 'Satisfies Computer Science Minor (Minor): Minor Core' })).toHaveTextContent('CS-m');
  });

  it('renders all shortName pills without +N or rail on Transfer Credits Section cards, handles articulated vs unarticulated vs substitute vs waive, and updates synchronously', async () => {
    const schedule = createEmptySchedule();
    schedule.degreePrograms = ['gened-core', 'cs-major', 'cs-minor'];
    schedule.transferCourses = [
      {
        code: 'AP-CS',
        name: 'AP Computer Science A Very Long Course Title That Should Not Squash Badge',
        credits: 1,
        isTransfer: true,
        satisfiesCourse: 'CS120',
      },
      {
        code: 'ELEC-100',
        name: 'Unarticulated Transfer Credit',
        credits: 1,
        isTransfer: true,
        satisfiesCourse: null,
      },
      {
        code: 'ELEC-SUB',
        name: 'Substituted Transfer Credit',
        credits: 1,
        isTransfer: true,
        satisfiesCourse: null,
      },
    ];
    schedule.degreeOverrides = [
      {
        id: 'ov-sub-1',
        programId: 'cs-major',
        groupId: 'cs-elec',
        action: 'substitute',
        sourceCode: 'ELEC-SUB',
        note: 'Advisor sub',
      },
      {
        id: 'ov-waive-1',
        programId: 'gened-core',
        groupId: 'gened-ns',
        action: 'waive',
        note: 'Waived NS',
      },
    ];
    localStorage.setItem('course_scheduler_data', JSON.stringify(schedule));

    const { container } = render(<App />);
    const transferGrid = container.querySelector('.transferCourseGrid');
    expect(transferGrid).not.toBeNull();

    // Articulated transfer course AP-CS -> CS120 shows all 3 shortName pills (GenEd, CS Major, CS Minor), no +N, no rail
    const apCsCard = (await within(transferGrid).findByRole('heading', { name: 'AP-CS' })).closest('.course');
    expect(await within(apCsCard).findByRole('button', { name: 'Satisfies General Education (GenEd): Quantitative Reasoning' })).toHaveTextContent('GenEd');
    expect(within(apCsCard).getByRole('button', { name: 'Satisfies Computer Science (Major): CS Core' })).toHaveTextContent('CS Major');
    expect(within(apCsCard).getByRole('button', { name: 'Satisfies Computer Science Minor (Minor): Minor Core' })).toHaveTextContent('CS Minor');
    expect(within(apCsCard).queryByText(/^\+\d+$/)).toBeNull();
    expect(apCsCard.querySelector('.degree-badge-rail')).toBeNull();

    // Unarticulated ELEC-100 gets no badges (waive on gened-ns also creates no badges)
    const elec100Card = within(transferGrid).getByRole('heading', { name: 'ELEC-100' }).closest('.course');
    expect(within(elec100Card).queryByRole('button', { name: /Satisfies/i })).toBeNull();

    // Substituted ELEC-SUB gets CS Major badge with "(via substitution)" in aria-label
    const elecSubCard = within(transferGrid).getByRole('heading', { name: 'ELEC-SUB' }).closest('.course');
    const subPill = within(elecSubCard).getByRole('button', {
      name: 'Satisfies Computer Science (Major): CS Electives (via substitution)',
    });
    expect(subPill).toHaveTextContent('CS Major');

    // Edit ELEC-100 equivalency to MATH101 (1.0 cr QR) -> synchronously grants GenEd badge
    fireEvent.click(elec100Card);
    fireEvent.click(screen.getByRole('button', { name: /Edit Details/i }));
    const satisfiesInput = screen.getByLabelText(/Edit Satisfies Course/i);
    fireEvent.change(satisfiesInput, { target: { value: 'MATH101' } });
    fireEvent.click(screen.getByRole('button', { name: /Save Changes/i }));

    const updatedElec100Card = within(transferGrid).getByRole('heading', { name: 'ELEC-100' }).closest('.course');
    expect(
      within(updatedElec100Card).getByRole('button', {
        name: 'Satisfies General Education (GenEd): Quantitative Reasoning',
      })
    ).toHaveTextContent('GenEd');

    // Remove AP-CS via ManageCourseDialog -> ELEC-100 remains badged, AP-CS is gone
    fireEvent.click(within(transferGrid).getByRole('heading', { name: 'AP-CS' }).closest('.course'));
    fireEvent.click(screen.getByRole('button', { name: /Remove Course from Schedule/i }));
    fireEvent.click(screen.getByRole('button', { name: /Yes, Remove Course/i }));
    expect(within(transferGrid).queryByRole('heading', { name: 'AP-CS' })).toBeNull();
    expect(
      within(within(transferGrid).getByRole('heading', { name: 'ELEC-100' }).closest('.course')).getByRole('button', {
        name: 'Satisfies General Education (GenEd): Quantitative Reasoning',
      })
    ).toBeInTheDocument();
  });

  it('updates Schedule badges synchronously on add/move/remove and renders badges in Read-Only Schedule Snapshot mode', async () => {
    const schedule = createEmptySchedule();
    schedule.degreePrograms = ['gened-core', 'cs-major'];
    schedule.years[0][0] = [MOCK_COURSES[0]]; // CS120 in Term 1
    localStorage.setItem('course_scheduler_data', JSON.stringify(schedule));

    scheduleApi.addCourseToSchedule.mockImplementation(async (termList, course, prev) => {
      const next = structuredClone(prev);
      next.years[termList[0]][termList[1]].push(course);
      return next;
    });
    scheduleApi.moveCourseInSchedule.mockResolvedValue({});
    scheduleApi.removeCourseFromSchedule.mockResolvedValue({});

    const { container } = render(<App />);
    const scheduleArea = container.querySelector('.scheduleArea');

    // Initially CS120 in Term 1 has GE + CS badges
    const cs120TermCard = (await within(scheduleArea).findByRole('heading', { name: 'CS120' })).closest('.course');
    expect(await within(cs120TermCard).findByRole('button', { name: 'Satisfies General Education (GenEd): Quantitative Reasoning' })).toBeInTheDocument();

    // Add CS240 to Term 2 via AvailableCourses Add Course dialog
    const availArea = container.querySelector('.availableCourses');
    const cs240AvailCard = within(availArea).getByRole('heading', { name: 'CS240' }).closest('.course');
    fireEvent.click(within(cs240AvailCard).getByRole('button', { name: /Add Course to Schedule/i }));
    fireEvent.change(screen.getByLabelText(/^Term:$/i), { target: { value: '1' } });
    fireEvent.click(screen.getByTestId('submit-add-course'));

    const cs240TermCard = (await within(scheduleArea).findByRole('heading', { name: 'CS240' })).closest('.course');
    expect(
      within(cs240TermCard).getByRole('button', { name: 'Satisfies Computer Science (Major): CS Electives' })
    ).toHaveTextContent('CS');

    // Move CS240 to Term 3 -> badge remains attributed at its new Term coordinate
    fireEvent.click(cs240TermCard);
    fireEvent.change(screen.getByLabelText(/Target Term:/i), { target: { value: '2' } });
    fireEvent.click(screen.getByRole('button', { name: /^Move Course$/i }));
    const movedCs240Card = (await within(scheduleArea).findByRole('heading', { name: 'CS240' })).closest('.course');
    expect(
      within(movedCs240Card).getByRole('button', { name: 'Satisfies Computer Science (Major): CS Electives' })
    ).toHaveTextContent('CS');

    // Remove CS240 -> CS240 returns to catalog and leaves Term 3
    fireEvent.click(movedCs240Card);
    fireEvent.click(screen.getByRole('button', { name: /Remove Course from Schedule/i }));
    fireEvent.click(screen.getByRole('button', { name: /Yes, Remove Course/i }));
    expect(within(scheduleArea).queryByRole('heading', { name: 'CS240' })).toBeNull();

    // View a Read-Only Schedule Snapshot via Import/Export dialog file input
    const snapshotSchedule = {
      ...createEmptySchedule(),
      degreePrograms: ['cs-minor'],
      transferCourses: [
        { code: 'AP-CS', name: 'AP CS', credits: 1, isTransfer: true, satisfiesCourse: 'CS120' },
      ],
      years: [
        [[MOCK_COURSES[1]], [], []], // CS220 in Term 1
        [[], [], []],
        [[], [], []],
        [[], [], []],
      ],
    };
    const snapshot = {
      schemaVersion: 2,
      exportedAt: '2026-12-06T12:00:00.000Z',
      studentName: 'Snapshot Student',
      ...snapshotSchedule,
    };
    fireEvent.click(screen.getByRole('button', { name: /Import \/ Export/i }));
    const fileInput = document.getElementById('scheduleFileInput');
    const file = new File([JSON.stringify(snapshot)], 'Snapshot_Student.json', { type: 'application/json' });
    fireEvent.change(fileInput, { target: { files: [file] } });
    fireEvent.click(await screen.findByRole('button', { name: /View Read-Only/i }));

    expect(await screen.findByRole('status')).toHaveTextContent('Snapshot Student');
    const roTransferGrid = container.querySelector('.transferCourseGrid');
    const roApCard = within(roTransferGrid).getByRole('heading', { name: 'AP-CS' }).closest('.course');
    expect(
      within(roApCard).getByRole('button', { name: 'Satisfies Computer Science Minor (Minor): Minor Core' })
    ).toHaveTextContent('CS Minor');

    const roCs220Card = within(scheduleArea).getByRole('heading', { name: 'CS220' }).closest('.course');
    expect(
      within(roCs220Card).getByRole('button', { name: 'Satisfies Computer Science Minor (Minor): Minor Core' })
    ).toHaveTextContent('CS-m');
  });
});
