import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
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
];

const MOCK_PROGRAMS = [
  {
    id: 'gened-core',
    name: 'General Education',
    type: 'gened',
    totalCreditsMin: 4,
    groups: [
      { id: 'gened-qr', name: 'Quantitative Reasoning', type: 'filter_credits', attributes: ['QR'], minCredits: 2.0 },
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
  {
    id: 'ds-major',
    name: 'Data Science',
    type: 'major',
    groups: [
      { id: 'ds-core', name: 'Data Science Core', type: 'all_of', courses: ['CS120'] },
      { id: 'ds-elec', name: 'Data Electives', type: 'pick_from', courses: ['CS240'], minCourses: 1 },
    ],
  },
];

describe('Requirement Satisfaction Badge Portal Tooltips (Ticket #66)', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    scheduleApi.fetchCourses.mockResolvedValue(MOCK_COURSES);
    scheduleApi.fetchPrograms.mockResolvedValue(MOCK_PROGRAMS);
  });

  it('opens a document.body portal tooltip on hover/focus of an AvailableCourses badge pill with aria-describedby and dismisses on blur/pointer leave', async () => {
    const schedule = createEmptySchedule();
    schedule.degreePrograms = ['gened-core', 'cs-major'];
    localStorage.setItem('course_scheduler_data', JSON.stringify(schedule));

    const { container } = render(<App />);
    const availArea = container.querySelector('.availableCourses');

    const cs120Heading = await within(availArea).findByRole('heading', { name: 'CS120' });
    const cs120Card = cs120Heading.closest('.course');
    const csMajorPill = await within(cs120Card).findByRole('button', {
      name: 'Eligible for Computer Science (Major): CS Core',
    });

    // Closed initially: no tooltip and no aria-describedby
    expect(screen.queryByRole('tooltip')).toBeNull();
    expect(csMajorPill).not.toHaveAttribute('aria-describedby');

    // Focus opens portal tooltip directly in document.body linked via aria-describedby
    fireEvent.focus(csMajorPill);
    const focusTooltip = screen.getByRole('tooltip');
    expect(focusTooltip).toBeInTheDocument();
    expect(focusTooltip.parentElement).toBe(document.body);
    expect(cs120Card.contains(focusTooltip)).toBe(false);
    expect(focusTooltip).toHaveAttribute('id');
    expect(csMajorPill).toHaveAttribute('aria-describedby', focusTooltip.getAttribute('id'));
    expect(focusTooltip).toHaveTextContent('Eligible for Computer Science (Major): CS Core');

    // Blur dismisses tooltip and clears aria-describedby
    fireEvent.blur(csMajorPill);
    expect(screen.queryByRole('tooltip')).toBeNull();
    expect(csMajorPill).not.toHaveAttribute('aria-describedby');

    // Hover opens tooltip and pointer leave dismisses it
    fireEvent.mouseEnter(csMajorPill);
    const hoverTooltip = screen.getByRole('tooltip');
    expect(hoverTooltip).toHaveTextContent('Eligible for Computer Science (Major): CS Core');
    expect(csMajorPill).toHaveAttribute('aria-describedby', hoverTooltip.getAttribute('id'));

    fireEvent.mouseLeave(csMajorPill);
    expect(screen.queryByRole('tooltip')).toBeNull();
    expect(csMajorPill).not.toHaveAttribute('aria-describedby');
  });

  it('anchors Term and Transfer Credits Section tooltips via getBoundingClientRect() and annotates (via substitution)', async () => {
    const schedule = createEmptySchedule();
    schedule.degreePrograms = ['gened-core', 'cs-major'];
    schedule.years[0][0] = [MOCK_COURSES[0]]; // CS120 in Term 1
    schedule.transferCourses = [
      { code: 'AP-CS', name: 'AP CS', credits: 1, isTransfer: true, satisfiesCourse: 'CS120' },
      { code: 'ELEC-SUB', name: 'Substituted Elective', credits: 1, isTransfer: true, satisfiesCourse: null },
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
    ];
    localStorage.setItem('course_scheduler_data', JSON.stringify(schedule));

    const { container } = render(<App />);
    const scheduleArea = container.querySelector('.scheduleArea');
    const transferGrid = container.querySelector('.transferCourseGrid');

    // Term card pill anchored via getBoundingClientRect()
    const termCs120Card = (await within(scheduleArea).findByRole('heading', { name: 'CS120' })).closest('.course');
    const termGePill = await within(termCs120Card).findByRole('button', {
      name: 'Satisfies General Education (GenEd): Quantitative Reasoning',
    });
    vi.spyOn(termGePill, 'getBoundingClientRect').mockReturnValue({
      left: 300,
      top: 240,
      width: 40,
      height: 20,
      right: 340,
      bottom: 260,
    });

    fireEvent.mouseEnter(termGePill);
    const termTooltip = screen.getByRole('tooltip');
    expect(termTooltip.parentElement).toBe(document.body);
    expect(scheduleArea.contains(termTooltip)).toBe(false);
    expect(termTooltip).toHaveStyle({ position: 'fixed', left: '320px', top: '232px' });
    expect(termTooltip).toHaveTextContent('Satisfies General Education (GenEd): Quantitative Reasoning');
    expect(termGePill).toHaveAttribute('aria-describedby', termTooltip.getAttribute('id'));

    fireEvent.mouseLeave(termGePill);
    expect(screen.queryByRole('tooltip')).toBeNull();

    // Near top viewport edge flips below trigger
    vi.spyOn(termGePill, 'getBoundingClientRect').mockReturnValue({
      left: 20,
      top: 30,
      width: 30,
      height: 20,
      right: 50,
      bottom: 50,
    });
    fireEvent.focus(termGePill);
    const bottomTooltip = screen.getByRole('tooltip');
    expect(bottomTooltip).toHaveClass('placement-bottom');
    expect(bottomTooltip).toHaveStyle({ position: 'fixed', left: '140px', top: '58px' });
    fireEvent.blur(termGePill);

    // At or partially above top viewport edge (rect.top <= 0) flips below and clamps top >= 12px
    vi.spyOn(termGePill, 'getBoundingClientRect').mockReturnValue({
      left: 200,
      top: 0,
      width: 40,
      height: 20,
      right: 240,
      bottom: 20,
    });
    fireEvent.focus(termGePill);
    const flushTopTooltip = screen.getByRole('tooltip');
    expect(flushTopTooltip).toHaveClass('placement-bottom');
    expect(flushTopTooltip).toHaveStyle({ position: 'fixed', left: '220px', top: '28px' });
    fireEvent.blur(termGePill);

    vi.spyOn(termGePill, 'getBoundingClientRect').mockReturnValue({
      left: 200,
      top: -16,
      width: 40,
      height: 20,
      right: 240,
      bottom: 0,
    });
    fireEvent.focus(termGePill);
    const aboveTopTooltip = screen.getByRole('tooltip');
    expect(aboveTopTooltip).toHaveClass('placement-bottom');
    expect(aboveTopTooltip).toHaveStyle({ position: 'fixed', left: '220px', top: '12px' });
    fireEvent.blur(termGePill);

    // Articulated Transfer Course card tooltip
    const apCsCard = within(transferGrid).getByRole('heading', { name: 'AP-CS' }).closest('.course');
    const apCsPill = within(apCsCard).getByRole('button', {
      name: 'Satisfies Computer Science (Major): CS Core',
    });
    fireEvent.focus(apCsPill);
    expect(screen.getByRole('tooltip')).toHaveTextContent('Satisfies Computer Science (Major): CS Core');
    fireEvent.blur(apCsPill);

    // Substituted Transfer Course card tooltip includes (via substitution)
    const elecSubCard = within(transferGrid).getByRole('heading', { name: 'ELEC-SUB' }).closest('.course');
    const subPill = within(elecSubCard).getByRole('button', {
      name: 'Satisfies Computer Science (Major): CS Electives (via substitution)',
    });
    fireEvent.mouseEnter(subPill);
    const subTooltip = screen.getByRole('tooltip');
    expect(subTooltip).toHaveTextContent('Satisfies Computer Science (Major): CS Electives (via substitution)');
    fireEvent.mouseLeave(subPill);
  });

  it('supports +N overflow pill hover/focus/click-to-pin/toggle, lists all overflow programs with (via substitution), and dismisses on outside click', async () => {
    const schedule = createEmptySchedule();
    schedule.degreePrograms = ['gened-core', 'cs-major', 'cs-minor', 'ds-major'];
    schedule.years[0][0] = [MOCK_COURSES[2]]; // CS240 in Term 1
    schedule.degreeOverrides = [
      {
        id: 'ov-sub-minor',
        programId: 'cs-minor',
        groupId: 'cs-minor-core',
        action: 'substitute',
        sourceCode: 'CS240',
        targetCode: 'CS120',
        note: 'Sub CS240 for CS120 in minor',
      },
    ];
    localStorage.setItem('course_scheduler_data', JSON.stringify(schedule));

    const { container } = render(<App />);
    const scheduleArea = container.querySelector('.scheduleArea');
    const cs240Card = (await within(scheduleArea).findByRole('heading', { name: 'CS240' })).closest('.course');

    const overflowPill = await within(cs240Card).findByRole('button', {
      name: /2 more matching programs/i,
    });
    expect(overflowPill).toHaveTextContent('+2');
    expect(overflowPill).not.toHaveAttribute('aria-describedby');

    // Hover shows all overflow programs + types + groups + substitution annotation
    fireEvent.mouseEnter(overflowPill);
    const hoverTooltip = screen.getByRole('tooltip');
    expect(hoverTooltip).toHaveTextContent('Satisfies Computer Science Minor (Minor): Minor Core (via substitution)');
    expect(hoverTooltip).toHaveTextContent('Satisfies Data Science (Major): Data Electives');
    expect(overflowPill).toHaveAttribute('aria-describedby', hoverTooltip.getAttribute('id'));

    // Pointer leave closes when unpinned
    fireEvent.mouseLeave(overflowPill);
    expect(screen.queryByRole('tooltip')).toBeNull();
    expect(overflowPill).not.toHaveAttribute('aria-describedby');

    // Focus opens and blur closes when unpinned
    fireEvent.focus(overflowPill);
    expect(screen.getByRole('tooltip')).toBeInTheDocument();
    fireEvent.blur(overflowPill);
    expect(screen.queryByRole('tooltip')).toBeNull();

    // Click pins tooltip open, stops propagation (no ManageCourseDialog), and stays open on pointer leave and blur
    fireEvent.click(overflowPill);
    expect(screen.queryByRole('heading', { name: /Manage Course/i })).toBeNull();
    const pinnedTooltip = screen.getByRole('tooltip');
    expect(pinnedTooltip).toHaveClass('is-pinned');
    expect(overflowPill).toHaveAttribute('aria-describedby', pinnedTooltip.getAttribute('id'));

    fireEvent.mouseLeave(overflowPill);
    fireEvent.blur(overflowPill);
    expect(screen.getByRole('tooltip')).toBeInTheDocument();

    // Clicking inside the pinned tooltip does not dismiss it
    fireEvent.click(pinnedTooltip);
    expect(screen.getByRole('tooltip')).toBeInTheDocument();

    // Clicking outside dismisses pinned tooltip
    fireEvent.click(document.body);
    expect(screen.queryByRole('tooltip')).toBeNull();
    expect(overflowPill).not.toHaveAttribute('aria-describedby');

    // Clicking +2 again pins, and clicking +2 a second time toggles it closed
    fireEvent.click(overflowPill);
    expect(screen.getByRole('tooltip')).toBeInTheDocument();
    fireEvent.click(overflowPill);
    expect(screen.queryByRole('tooltip')).toBeNull();

    // Clicking another badge pill while +2 is pinned dismisses +2 even though pills stopPropagation
    const gePill = within(cs240Card).getByRole('button', {
      name: 'Satisfies General Education (GenEd): Quantitative Reasoning',
    });
    fireEvent.click(overflowPill);
    expect(screen.getByRole('tooltip')).toHaveClass('is-pinned');
    fireEvent.click(gePill);
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('dismisses open tooltips on Escape (stopping propagation so parent dialogs stay open) and on window/container scroll', async () => {
    const schedule = createEmptySchedule();
    schedule.degreePrograms = ['gened-core', 'cs-major', 'cs-minor'];
    schedule.years[0][0] = [MOCK_COURSES[0]]; // CS120 in Term 1 (+1 overflow)
    localStorage.setItem('course_scheduler_data', JSON.stringify(schedule));

    const parentKeyDownSpy = vi.fn();
    const docEscapeSpy = vi.fn((e) => {
      if (e.key === 'Escape') {
        // Simulates a parent modal/drawer Escape handler
      }
    });
    document.addEventListener('keydown', docEscapeSpy);

    try {
      const { container } = render(
        <div onKeyDown={parentKeyDownSpy}>
          <App />
        </div>
      );

      const availArea = container.querySelector('.availableCourses');
      const scheduleArea = container.querySelector('.scheduleArea');

      // 1. Escape on focused individual pill in AvailableCourses (CS220) dismisses tooltip and stops propagation
      const availCs220Card = (await within(availArea).findByRole('heading', { name: 'CS220' })).closest('.course');
      const availPill = await within(availCs220Card).findByRole('button', {
        name: 'Eligible for Computer Science (Major): CS Core',
      });
      fireEvent.focus(availPill);
      expect(screen.getByRole('tooltip')).toBeInTheDocument();

      fireEvent.keyDown(availPill, { key: 'Escape' });
      expect(screen.queryByRole('tooltip')).toBeNull();
      expect(parentKeyDownSpy).not.toHaveBeenCalled();
      expect(docEscapeSpy).not.toHaveBeenCalled();

      // Second Escape (when no tooltip is open) propagates normally to parent dialog/document
      fireEvent.keyDown(availPill, { key: 'Escape' });
      expect(parentKeyDownSpy).toHaveBeenCalledTimes(1);
      expect(docEscapeSpy).toHaveBeenCalledTimes(1);

      parentKeyDownSpy.mockClear();
      docEscapeSpy.mockClear();

      // 2. Escape on pinned +1 overflow pill dismisses without propagating
      const termCs120Card = within(scheduleArea).getByRole('heading', { name: 'CS120' }).closest('.course');
      const overflowPill = within(termCs120Card).getByRole('button', {
        name: /1 more matching program/i,
      });
      fireEvent.click(overflowPill);
      expect(screen.getByRole('tooltip')).toBeInTheDocument();

      fireEvent.keyDown(document, { key: 'Escape' });
      expect(screen.queryByRole('tooltip')).toBeNull();
      expect(docEscapeSpy).not.toHaveBeenCalled();

      // 3. Container scroll on .term dismisses open tooltip (capture phase)
      fireEvent.click(overflowPill);
      expect(screen.getByRole('tooltip')).toBeInTheDocument();
      const termEl = termCs120Card.closest('.term');
      fireEvent.scroll(termEl);
      expect(screen.queryByRole('tooltip')).toBeNull();

      // 4. Container scroll on .coursesList and .availableCourses dismisses open tooltip
      fireEvent.mouseEnter(availPill);
      expect(screen.getByRole('tooltip')).toBeInTheDocument();
      const coursesListEl = availArea.querySelector('.coursesList');
      fireEvent.scroll(coursesListEl);
      expect(screen.queryByRole('tooltip')).toBeNull();

      fireEvent.mouseEnter(availPill);
      expect(screen.getByRole('tooltip')).toBeInTheDocument();
      fireEvent.scroll(availArea);
      expect(screen.queryByRole('tooltip')).toBeNull();

      // 5. Window scroll dismisses open tooltip
      fireEvent.focus(availPill);
      expect(screen.getByRole('tooltip')).toBeInTheDocument();
      fireEvent.scroll(window);
      expect(screen.queryByRole('tooltip')).toBeNull();
    } finally {
      document.removeEventListener('keydown', docEscapeSpy);
    }
  });

  it('styles portal tooltips with Catppuccin Mocha tokens meeting WCAG 2.1 AA (>= 4.5:1) contrast', () => {
    const currentDir = path.dirname(fileURLToPath(import.meta.url));
    const css = fs.readFileSync(path.resolve(currentDir, '../index.css'), 'utf-8');
    const relativeLuminance = (hex) => {
      const [r, g, b] = [1, 3, 5]
        .map((idx) => parseInt(hex.slice(idx, idx + 2), 16) / 255)
        .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const contrastRatio = (a, b) => {
      const l1 = relativeLuminance(a);
      const l2 = relativeLuminance(b);
      return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    };

    expect(css).toMatch(/\.degree-badge-tooltip\s*\{[^}]*position:\s*fixed;/);
    expect(css).toMatch(/\.degree-badge-tooltip\s*\{[^}]*background:\s*var\(--crust,\s*#11111b\)/);
    expect(css).toMatch(/\.degree-badge-tooltip\s*\{[^}]*color:\s*var\(--text,\s*#cdd6f4\)/);

    const crustHex = css.match(/--crust:\s*(#[0-9a-fA-F]{6})/)?.[1];
    const textHex = css.match(/--text:\s*(#[0-9a-fA-F]{6})/)?.[1];
    const subtext1Hex = css.match(/--subtext1:\s*(#[0-9a-fA-F]{6})/)?.[1];
    const subtext0Hex = css.match(/--subtext0:\s*(#[0-9a-fA-F]{6})/)?.[1];

    expect(contrastRatio(textHex, crustHex)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(subtext1Hex, crustHex)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(subtext0Hex, crustHex)).toBeGreaterThanOrEqual(4.5);
  });
});
