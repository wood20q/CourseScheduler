import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import fs from 'fs';
import path from 'path';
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
  { id: 4, code: 'BIO105', name: 'Intro to Biology', credits: 1, prerequisites: [], corequisites: [], attributes: ['NS'] },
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
      { id: 'cs-minor-core', name: 'Minor Core', type: 'all_of', courses: ['CS120'] },
    ],
  },
];

describe('Requirement Satisfaction Badge click-to-inspect in DegreeAuditDrawer (Ticket #67)', () => {
  let scrollIntoViewMock;
  let originalScrollIntoView;

  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    scheduleApi.fetchCourses.mockResolvedValue(MOCK_COURSES);
    scheduleApi.fetchPrograms.mockResolvedValue(MOCK_PROGRAMS);

    originalScrollIntoView = Element.prototype.scrollIntoView;
    scrollIntoViewMock = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoViewMock;
  });

  afterEach(() => {
    Element.prototype.scrollIntoView = originalScrollIntoView;
  });

  it('opens DegreeAuditDrawer, focuses the clicked program, scrolls its section into view, and does not open AddCourseDialog when clicking a badge in AvailableCourses', async () => {
    const schedule = createEmptySchedule();
    schedule.degreePrograms = ['gened-core', 'cs-major'];
    localStorage.setItem('course_scheduler_data', JSON.stringify(schedule));

    const { container } = render(<App />);

    const availableSection = container.querySelector('.availableCourses');
    const cs220Heading = await within(availableSection).findByRole('heading', { name: 'CS220' });
    const cs220Card = cs220Heading.closest('.course');

    const csMajorBadge = await within(cs220Card).findByRole('button', {
      name: 'Eligible for Computer Science (Major): CS Core',
    });

    fireEvent.click(csMajorBadge);

    expect(screen.queryByRole('heading', { name: /Add Course to Schedule/i })).toBeNull();

    const drawer = await screen.findByRole('complementary', { name: /Degree Audit/i });
    const csMajorSection = within(drawer).getByRole('button', { name: /Computer Science\s+0\/2/i }).closest('section');
    const genedAccordionBtn = within(drawer).getByRole('button', { name: /General Education\s+0\/2/i });
    const csMajorAccordionBtn = within(drawer).getByRole('button', { name: /Computer Science\s+0\/2/i });

    expect(csMajorAccordionBtn).toHaveAttribute('aria-expanded', 'true');
    expect(genedAccordionBtn).toHaveAttribute('aria-expanded', 'false');
    expect(within(csMajorSection).getByText('CS Core')).toBeInTheDocument();

    expect(scrollIntoViewMock).toHaveBeenCalledTimes(1);
    expect(scrollIntoViewMock).toHaveBeenCalledWith({ block: 'nearest', behavior: 'smooth' });
    expect(scrollIntoViewMock.mock.instances[0]).toBe(csMajorSection);
  });

  it('opens DegreeAuditDrawer and focuses the clicked program without opening ManageCourseDialog when clicking badges on Term and Transfer Credits Section cards', async () => {
    const schedule = createEmptySchedule();
    schedule.degreePrograms = ['gened-core', 'cs-major', 'cs-minor'];
    schedule.transferCourses = [
      {
        code: 'AP-CS',
        name: 'AP Computer Science A',
        credits: 1,
        isTransfer: true,
        satisfiesCourse: 'CS120',
      },
    ];
    schedule.years[0][0] = [
      MOCK_COURSES[1], // CS220 -> satisfies cs-major (CS Core)
    ];
    localStorage.setItem('course_scheduler_data', JSON.stringify(schedule));

    const { container } = render(<App />);

    // 1. Click badge on Term card (CS220 -> CS Major)
    const scheduleArea = container.querySelector('.scheduleArea');
    const cs220Card = (await within(scheduleArea).findByRole('heading', { name: 'CS220' })).closest('.course');
    const termCsBadge = await within(cs220Card).findByRole('button', {
      name: 'Satisfies Computer Science (Major): CS Core',
    });

    fireEvent.click(termCsBadge);

    expect(screen.queryByRole('heading', { name: /Manage Course/i })).toBeNull();
    const drawer = await screen.findByRole('complementary', { name: /Degree Audit/i });
    const csMajorAccordionBtn = within(drawer).getByRole('button', { name: /Computer Science\s+1\/2/i });
    const csMinorAccordionBtn = within(drawer).getByRole('button', { name: /Computer Science Minor\s+1\/1/i });
    expect(csMajorAccordionBtn).toHaveAttribute('aria-expanded', 'true');
    expect(csMinorAccordionBtn).toHaveAttribute('aria-expanded', 'false');
    expect(scrollIntoViewMock).toHaveBeenCalledTimes(1);
    expect(scrollIntoViewMock.mock.instances[0]).toBe(csMajorAccordionBtn.closest('section'));

    // 2. Click badge on Transfer Credits Section card (AP-CS -> CS Minor)
    const transferGrid = container.querySelector('.transferCourseGrid');
    const apCsCard = within(transferGrid).getByRole('heading', { name: 'AP-CS' }).closest('.course');
    const transferMinorBadge = within(apCsCard).getByRole('button', {
      name: 'Satisfies Computer Science Minor (Minor): Minor Core',
    });

    fireEvent.click(transferMinorBadge);

    expect(screen.queryByRole('heading', { name: /Manage Course/i })).toBeNull();
    expect(csMinorAccordionBtn).toHaveAttribute('aria-expanded', 'true');
    expect(scrollIntoViewMock).toHaveBeenCalledTimes(2);
    expect(scrollIntoViewMock.mock.instances[1]).toBe(csMinorAccordionBtn.closest('section'));
  });

  it('force-re-expands manually collapsed accordions, scrolls on repeated clicks of the same program, harmonizes with navProgramChips, and does not spuriously scroll on toggle open', async () => {
    const schedule = createEmptySchedule();
    schedule.degreePrograms = ['gened-core', 'cs-major'];
    localStorage.setItem('course_scheduler_data', JSON.stringify(schedule));

    const { container } = render(<App />);

    const availableSection = container.querySelector('.availableCourses');
    const cs220Card = (await within(availableSection).findByRole('heading', { name: 'CS220' })).closest('.course');
    const csMajorBadge = await within(cs220Card).findByRole('button', {
      name: 'Eligible for Computer Science (Major): CS Core',
    });

    // Open drawer manually first
    fireEvent.click(screen.getByRole('button', { name: /Degree Audit/i }));
    const drawer = await screen.findByRole('complementary', { name: /Degree Audit/i });
    const csMajorAccordionBtn = within(drawer).getByRole('button', { name: /Computer Science\s+0\/2/i });
    const genedAccordionBtn = within(drawer).getByRole('button', { name: /General Education\s+0\/2/i });

    expect(csMajorAccordionBtn).toHaveAttribute('aria-expanded', 'true');
    expect(scrollIntoViewMock).not.toHaveBeenCalled();

    // Manually collapse Computer Science
    fireEvent.click(csMajorAccordionBtn);
    expect(csMajorAccordionBtn).toHaveAttribute('aria-expanded', 'false');

    // Click CS Major badge -> force-re-expands and scrolls
    fireEvent.click(csMajorBadge);
    expect(csMajorAccordionBtn).toHaveAttribute('aria-expanded', 'true');
    expect(scrollIntoViewMock).toHaveBeenCalledTimes(1);

    // Manually collapse Computer Science again and click the SAME badge again -> monotonic seq triggers again
    fireEvent.click(csMajorAccordionBtn);
    expect(csMajorAccordionBtn).toHaveAttribute('aria-expanded', 'false');

    fireEvent.click(csMajorBadge);
    expect(csMajorAccordionBtn).toHaveAttribute('aria-expanded', 'true');
    expect(scrollIntoViewMock).toHaveBeenCalledTimes(2);

    // Expand then manually collapse General Education, then click its header navProgramChip -> force-re-expands and scrolls
    expect(genedAccordionBtn).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(genedAccordionBtn);
    expect(genedAccordionBtn).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(genedAccordionBtn);
    expect(genedAccordionBtn).toHaveAttribute('aria-expanded', 'false');
    const navChip = container.querySelector('.navProgramChip');
    fireEvent.click(navChip);
    expect(genedAccordionBtn).toHaveAttribute('aria-expanded', 'true');
    expect(scrollIntoViewMock).toHaveBeenCalledTimes(3);

    // Close drawer via .btn-close-drawer, then re-open via Degree Audit toggle -> no stale scrollIntoView call
    const closeBtn = within(drawer).getByRole('button', { name: /Close Degree Audit/i });
    expect(closeBtn).toHaveClass('btn-close-drawer');
    fireEvent.click(closeBtn);
    expect(screen.queryByRole('complementary', { name: /Degree Audit/i })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Degree Audit/i }));
    await screen.findByRole('complementary', { name: /Degree Audit/i });
    expect(scrollIntoViewMock).toHaveBeenCalledTimes(3);
  });

  it('allows clicking Requirement Satisfaction Badges to open and focus DegreeAuditDrawer in read-only Schedule Snapshot mode', async () => {
    const mySchedule = createEmptySchedule();
    mySchedule.degreePrograms = ['gened-core'];
    localStorage.setItem('course_scheduler_data', JSON.stringify(mySchedule));

    const sharedSchedule = createEmptySchedule();
    sharedSchedule.years[0][0] = [MOCK_COURSES[1]]; // CS220
    const snapshot = {
      schemaVersion: 2,
      exportedAt: '2026-12-01T10:00:00.000Z',
      studentName: 'Jordan Lee',
      ...sharedSchedule,
      degreePrograms: ['gened-core', 'cs-major'],
      degreeOverrides: [],
    };

    const { container } = render(<App />);
    await screen.findByRole('button', { name: /General Education\s+0\/2/i });

    // Open snapshot in read-only mode
    fireEvent.click(screen.getByRole('button', { name: /import \/ export/i }));
    const fileInput = document.getElementById('scheduleFileInput');
    const file = new File([JSON.stringify(snapshot)], 'Jordan_v2.json', { type: 'application/json' });
    fireEvent.change(fileInput, { target: { files: [file] } });
    fireEvent.click(await screen.findByRole('button', { name: /view read-only/i }));

    expect(screen.getByRole('status')).toHaveTextContent(/Read-Only/i);

    // Click badge on scheduled CS220 card in Term 1
    const scheduleArea = container.querySelector('.scheduleArea');
    const cs220Card = within(scheduleArea).getByRole('heading', { name: 'CS220' }).closest('.course');
    const csBadge = within(cs220Card).getByRole('button', {
      name: 'Satisfies Computer Science (Major): CS Core',
    });

    fireEvent.click(csBadge);

    expect(screen.queryByRole('heading', { name: /Manage Course/i })).toBeNull();
    const drawer = await screen.findByRole('complementary', { name: /Degree Audit/i });
    const csMajorAccordionBtn = within(drawer).getByRole('button', { name: /Computer Science\s+0\/2/i });
    expect(csMajorAccordionBtn).toHaveAttribute('aria-expanded', 'true');
    expect(within(drawer).getByRole('button', { name: /^Computer Science$/i })).toBeDisabled();
    expect(scrollIntoViewMock).toHaveBeenCalledTimes(1);

    // localStorage remains untouched
    const stored = JSON.parse(localStorage.getItem('course_scheduler_data'));
    expect(stored.degreePrograms).toEqual(['gened-core']);
  });

  it('styles .btn-close-drawer as a 28px dark-theme circular button in client/src/index.css', () => {
    const localCssPath = path.resolve('src/index.css');
    const cssPath = fs.existsSync(localCssPath) ? localCssPath : path.resolve('client/src/index.css');
    const css = fs.readFileSync(cssPath, 'utf-8');
    const ruleMatch = css.match(/\.btn-close-drawer\s*\{[^}]+\}/);
    expect(ruleMatch).not.toBeNull();
    const rule = ruleMatch[0];
    expect(rule).toMatch(/width:\s*28px/);
    expect(rule).toMatch(/height:\s*28px/);
    expect(rule).toMatch(/border-radius:\s*50%/);
    expect(rule).toMatch(/--surface1/);
    expect(rule).toMatch(/--surface2/);
    expect(rule).toMatch(/--text/);
  });
});
