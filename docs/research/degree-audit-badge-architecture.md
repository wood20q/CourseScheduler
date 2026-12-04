# Audit: Existing Degree Audit, Degree Program, and Course Card Architecture

Research findings for [Wayfinder #57](https://github.com/wood20q/CourseScheduler/issues/57) (part of [Map #56](https://github.com/wood20q/CourseScheduler/issues/56)).

## 1. `Degree Program` and `Requirement Group` Data Structures

Programs are defined in `server/degreePrograms.js` (lines 1–173) as an array of `Degree Program` objects:

```js
{
  id: 'cs-major',
  name: 'Computer Science',
  type: 'gened' | 'major' | 'minor',
  totalCreditsMin?: number, // e.g., 36 on 'gened-core'
  groups: [RequirementGroup, ...]
}
```

Each `Requirement Group` has `{ id, name, type, ... }` with four supported `type`s (`client/src/utils/degreeAudit.js` lines 3–8, 360–380):

| Group `type` | Rule fields | Example (`server/degreePrograms.js`) |
| --- | --- | --- |
| `all_of` | `courses`: array of canonical codes or OR-arrays (e.g., `['CS310', 'CS370']`) | `cs-core`, `ds-foundations` |
| `pick_from` | `courses`, `minCourses?`, `minCredits?`, `minCourseCredits?`, `allowDoubleCount?` | `cs-math-theory`, `ds-domain-apps` |
| `filter_credits` | `departments?`, `minLevel?`, `maxLevel?`, `attributes?`, `minCourseCredits?`, `excludeCodes?`, `minCredits?`, `minCourses?`, `allowDoubleCount?` | `gened-hum`, `cs-electives` |
| `total_credits` | `minCredits` (evaluator exists, though `gened-core` currently uses program-level `totalCreditsMin: 36` instead) | — |

## 2. `Degree Audit` Evaluator (`client/src/utils/degreeAudit.js`)

`evaluateDegreeAudit({ schedule, programsCatalog, catalogCourses })` (lines 410–458) evaluates the student's `schedule.degreePrograms` and `schedule.degreeOverrides`:

1. **Course pool construction (`buildScheduledCoursePool`, lines 32–89)**:
   - Iterates `schedule.transferCourses` (`sourceType = 'transfer'`) followed by `schedule.years[y][t]` (`sourceType = 'term'`).
   - Assigns each entry an opaque sequential key: `` `${sourceType}:${idx++}:${rawCode}` ``.
   - **No location coordinates** (`yearIndex`, `termIndex`, `courseIndex`, or `transferIndex`) are stored on pool entries.

2. **`Course Equivalency` resolution (lines 46–60)**:
   - If `rawCourse.isTransfer && rawCourse.satisfiesCourse`, sets `equivCode = canonicalizeCode(rawCourse.satisfiesCourse)` and `effectiveCode = equivCode`.
   - If `rawCourse.isTransfer && !equivCode`, sets `isUnarticulatedTransfer = true`. Unarticulated transfers have `department: ''`, `level: null`, `attributes: []`, and are excluded from `all_of`, `pick_from`, and `filter_credits` matching (lines 92, 159, 259)—though their `credits` still count toward `totalCredits` and `total_credits`.
   - Catalog metadata (`attributes`, fallback `name`/`credits`) is looked up in `catalogCourses` by `effectiveCode`.

3. **Group evaluation order and double-counting (lines 3–8, 117–123, 319–389)**:
   - Groups within a program are sorted by `GROUP_PRIORITY`: `all_of` (0) → `pick_from` (1) → `filter_credits` (2) → `total_credits` (3), then restored to `program.groups` order for display (line 391).
   - `programConsumed` (`Set<entry.key>`) prevents a single scheduled course from satisfying multiple groups within the same `Degree Program`.
   - After each non-`gened` program (`program.type !== 'gened'`), its `programConsumed` keys are added to `crossProgramConsumed` (lines 385–389). Subsequent groups only reject `crossProgramConsumed` courses if `group.allowDoubleCount === false` (line 119); by default, cross-program double-counting is allowed.

4. **`Degree Requirement Override`s (`schedule.degreeOverrides`, lines 125–218, 252–257, 330–358)**:
   - Filtered by `o.programId === program.id` and `o.groupId === group.id`.
   - **Group-level `waive`** (`action === 'waive' && !o.targetCode`): marks the group `satisfied` (`isWaived: true`, `matchedCourses: []`).
   - **Slot-level `waive`** (`all_of` only, `action === 'waive'` matching `o.targetCode`): marks the slot `satisfied` (`isWaived: true`, `matchedCourse: null`).
   - **`substitute`** (`action === 'substitute'` with `o.sourceCode` and optional `o.targetCode`): matches a scheduled course via `entry.code === src || entry.effectiveCode === src` (which also allows unarticulated `Transfer Course`s to be substituted by their `code`). In `all_of` and `pick_from`/`filter_credits`, the matched course is added to `group.matchedCourses`.

5. **Catalog "Needed for Degree" helper (`getNeededCourseCodesForAudit`, lines 463–516)**:
   - Inspects unmet groups (`groupResult.status !== 'satisfied'`) across `auditResult.programs` and returns a single flat `Set<string>` of canonical `Catalog Course` codes (`all_of` remaining slot options, `pick_from` `groupDef.courses`, and `filter_credits` matching `catalogCourses`).

## 3. Course Card Components & `Unsatisfied Requirement Flag`

`CourseCard` (`client/src/components/CourseCard.jsx`, lines 1–79) is the single shared card component rendered in three contexts:

1. **Scheduled term courses (`App.jsx` lines 272–284, 412–420 → `Year.jsx` → `Term.jsx` → `CourseCard`)**:
   - `App.jsx` builds `enrichedYears` by attaching `validation` from `validateSchedule(displayedSchedule, catalogWithRules).diagnosticsMap.get(\`term-${yIdx}-${tIdx}-${cIdx}\`)` (`client/src/utils/requirementEngine.js` lines 250–270).
   - **Compact CSS (`client/src/index.css` lines 334–393)**: `.scheduleArea .course` forces a single-row flex layout (`flex-wrap: nowrap; min-height: 42px; overflow: hidden`) and hides all direct children except `.code`, `.credits`, and `.req-flag-container` via:
     ```css
     .scheduleArea .course > :not(.code, .credits, .req-flag-container) {
       display: none !important;
     }
     ```
2. **Scheduled `Transfer Course`s (`App.jsx` lines 405–410 → `TransferCreditsSection.jsx` lines 45–55 → `CourseCard`)**:
   - Passed `{ ...course, isTransfer: true }` directly from `displayedSchedule.transferCourses`.
   - Does **not** receive `validation` or `onInspectRequirement`.
   - Rendered in `.transferCourseGrid` using the full grid `.course` layout (showing `.courseHeader` with `.transferBadge`, `.code`, `.credits`, `.satisfiesCourse`, `.description`).
3. **Unscheduled `Catalog Course`s (`App.jsx` lines 393–401 → `AvailableCourses.jsx` lines 81–90 → `CourseCard`)**:
   - Passed raw catalog `course` + `onSelectCourse`.
   - Does **not** receive `validation`.
   - Filters out already-placed courses (`course.code` and `course.satisfiesCourse`) and optionally filters by `neededCourseCodes.has(canonicalizeCode(course.code))` when the `"Needed for Degree (N)"` toggle is active (`AvailableCourses.jsx` lines 15, 35–38, 57–66).

**`Unsatisfied Requirement Flag` (`client/src/components/RequirementFlag.jsx`, lines 1–40)**:
- Renders `.req-flag-container` → `.req-badge-pill` (`⚠️ Missing Req` or `🏷️ Waived`) only when `validation?.hasFlag` is true.
- Strictly represents `Prerequisite` / `Corequisite` / `Requirement Waiver` state from `requirementEngine.js`—completely independent of `Degree Audit` and `Degree Requirement Override`s.

## 4. What Is Already Computed vs. Missing for Per-Course `Degree Program` Attribution

### Already Computed
- **Per-group matched courses on the `Schedule`**: `evaluateDegreeAudit` populates `program.groups[].matchedCourses` with each matched entry (`key`, `code`, `effectiveCode`, `satisfiesCourse`, `isTransfer`, `credits`, etc.), including `Course Equivalency` resolution and `substitute` `Degree Requirement Override`s. `DegreeAuditDrawer.jsx` (lines 143–150) already renders these per group.
- **Unscheduled catalog matching primitives**: `matchesFilterCriteria` and `parseCourseCodeMetadata` in `degreeAudit.js` (and `getNeededCourseCodesForAudit`) already implement `all_of`, `pick_from`, and `filter_credits` matching against `catalogCourses`.

### Missing
1. **Per-course attribution index on `Schedule` (`degreeAudit` → `CourseCard`)**:
   - `evaluateDegreeAudit` only outputs a `program -> group -> matchedCourses[]` hierarchy; there is no reverse map from scheduled course to matching `Degree Program`s.
   - `buildScheduledCoursePool` uses sequential `idx++` keys (`transfer:0:CS120`, `term:5:CS220`) rather than deterministic schedule coordinates (`transfer-${cIdx}`, `term-${yIdx}-${tIdx}-${cIdx}` as used by `requirementEngine.js`), so `enrichedYears` and `TransferCreditsSection` cannot look up a course's audit attribution by coordinate without adding coordinate metadata or keying by location.
   - Neither `enrichedYears` (`App.jsx` line 272) nor `TransferCreditsSection` (`App.jsx` line 405) receives any `Degree Audit` attribution prop.
2. **Per-program eligibility lookup for unscheduled `Catalog Course`s**:
   - `getNeededCourseCodesForAudit` collapses all unmet groups across all programs into a single `Set<string>`, losing which `Degree Program`(s) each course belongs to and skipping already-satisfied groups. A dedicated helper is needed to map each `Catalog Course` code to the list of selected `Degree Program`s it can satisfy (excluding `total_credits` / `totalCreditsMin` generic credit minimums).
3. **Compact-mode CSS & `CourseCard` slot for badges**:
   - In `.scheduleArea .course` (`client/src/index.css` line 350), any new badge element added to `CourseCard` will be hidden by `:not(.code, .credits, .req-flag-container)` and constrained by `flex-wrap: nowrap; min-height: 42px; overflow: hidden` unless the card layout and CSS allowlist are updated.
