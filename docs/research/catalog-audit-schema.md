# Catalog Course Schema & Seed Data Audit for Degree-Rule Attributes

**Ticket**: [#38](https://github.com/wood20q/CourseScheduler/issues/38) (Wayfinder Map [#37](https://github.com/wood20q/CourseScheduler/issues/37))  
**Date**: 2026-12-01  
**Primary Sources**:
- `server/models/course.js`
- `server/courseUtils.js`
- `server/initialCourses.js`
- `server/index.js`
- `client/src/App.jsx`
- `client/src/utils/requirementEngine.js`
- `client/src/utils/scheduleMigration.js`
- `client/src/components/AddTransferCourseDialog.jsx`
- `client/src/components/TransferCreditsSection.jsx`
- `client/src/components/AvailableCourses.jsx`

---

## 1. Current `Catalog Course` Schema, Code Patterns, & Seed Data

### 1.1 Sequelize Model (`server/models/course.js:39-67`)
The `Course` model defines only the following columns (plus default Sequelize `id`, `createdAt`, `updatedAt`):

| Field | Type | Constraints / Defaults | Normalization / Validation |
|---|---|---|---|
| `code` | `DataTypes.STRING` | `allowNull: false`, `unique: true` | `canonicalizeCode()` trims, uppercases, strips matching outer `(...)`, removes all whitespace (`server/courseUtils.js:13-34`); must match `VALID_CODE_PATTERN = /^[A-Z0-9]+(-[A-Z0-9]+)*$/` and not be `AND`/`OR` (`server/courseUtils.js:6,39-44`). |
| `name` | `DataTypes.STRING` | `allowNull: false` | Trimmed on `POST`/`PUT` (`server/index.js:107`). |
| `credits` | `DataTypes.FLOAT` | `allowNull: false` | Validated on `POST`/`PUT` as non-negative finite number (`server/index.js:79-82`). |
| `description` | `DataTypes.TEXT` | `allowNull: true` | Free-text description. |
| `prerequisites` | `DataTypes.JSON` | `allowNull: true`, `defaultValue: []` | Normalized to DNF `Array<Array<string>>` (`server/models/course.js:13-15`). |
| `corequisites` | `DataTypes.JSON` | `allowNull: true`, `defaultValue: []` | Normalized to DNF `Array<Array<string>>` (`server/models/course.js:16-18`). |

There are **no** `department`, `level`, `attributes`, `genEd`, `distribution`, or `tags` columns in `Course`.

### 1.2 Seed Data (`server/initialCourses.js:1-24`) & Client Fallback (`client/src/App.jsx:28-35`)
- **Count**: `initialCourses` seeds **20** `Catalog Course`s (`id` 1–20); `FALLBACK_CATALOG` in `client/src/App.jsx` mirrors a 6-course subset (`CS120`, `CS220`, `MATH101`, `PHYS200`, `CS350`, `CS240`) with the same 7 fields.
- **Course-code patterns**: All 20 seeded courses strictly follow `^[A-Z]{2,4}\d{3}$` (2–4 uppercase letters + 3 digits, no spaces or hyphens).
- **Department prefixes (15 distinct)**:
  - `CS` (5): `CS120`, `CS220`, `CS240`, `CS310`, `CS350`
  - `MATH` (2): `MATH101`, `MATH215`
  - Single-course prefixes (13): `ENG200`, `HIST150`, `BIO105`, `ART110`, `PSY101`, `ECO201`, `PHYS200`, `MUS105`, `PHIL101`, `CHEM110`, `SOC101`, `COMM101`, `ENV101`
- **Level numbering**: All 20 seeded courses use 3-digit numbers across three bands:
  - `100`-level (`101`–`150`): 11 courses
  - `200`-level (`200`–`240`): 7 courses
  - `300`-level (`310`, `350`): 2 courses
  - (No 400-level or 4-digit codes in seed data, though `VALID_CODE_PATTERN` permits arbitrary alphanumeric tokens with hyphens such as `MATH101-B`.)
- **Credit precision**: Uses a fractional/unit credit scale (`0.25`, `0.5`, `1`) rather than 3–4 semester hours:
  - `1` credit: 10 courses (`CS120`, `CS220`, `MATH101`, `BIO105`, `PHYS200`, `CS310`, `CHEM110`, `CS350`, `MATH215`, `CS240`)
  - `0.5` credits: 8 courses (`ENG200`, `HIST150`, `PSY101`, `ECO201`, `PHIL101`, `SOC101`, `COMM101`, `ENV101`)
  - `0.25` credits: 2 courses (`ART110`, `MUS105`)
  - `calculateCredits` and `calculateTotalCredits` (`client/src/utils/scheduleMigration.js:127-141`) round totals to 2 decimal places (`Math.round(raw * 100) / 100`), and `AddTransferCourseDialog.jsx:98-99` uses `min="0.25" step="0.25"`.

---

## 2. Derivability vs. Required New `Catalog Course` Metadata

| Attribute | Derivable Today? | Analysis & Recommendation |
|---|---|---|
| **Department prefix** | **Partially** (from `code`) | Leading alpha match (`code.match(/^([A-Z]+)/)?.[1]`) accurately extracts all 15 prefixes in `initialCourses.js` (`CS`, `MATH`, `COMM`, etc.). However, `VALID_CODE_PATTERN` allows digits/hyphens anywhere, and `Transfer Course`s (e.g., `AP-CALC`) or cross-listed courses may not follow `DEPT###`. Derive from `code` as default, or support an optional explicit `department` override. |
| **Course level** | **Partially** (from `code`) | Extracting the first numeric block (`code.match(/(\d+)/)?.[1]`) and flooring to hundreds (`Math.floor(Number(n) / 100) * 100`) yields `100`, `200`, `300` for all 20 seeded courses. Fails for non-numeric codes (e.g., `AP-CALC`) unless mapped via `Course Equivalency`. |
| **General Education / Distribution attributes** | **No** | **Cannot be derived** from `code`, `name`, or free-text `description`. Department-to-GenEd heuristics break on interdisciplinary courses (`ENV101`) and cannot represent cross-cutting tags (e.g., Writing Intensive, Lab Science, Ethics, Humanities, Social Science). |

### Required Schema & Seed Additions
To support `Degree Program` filter rules (e.g., *"3.0 credits of `GENED_HUM`"* or *"2 upper-level `CS` electives at 300+ level"*):
1. Add `attributes` (`DataTypes.JSON`, `allowNull: true`, `defaultValue: []`) to `server/models/course.js` (e.g., canonical tags such as `["STEM", "LAB"]`, `["GENED_HUM"]`, `["GENED_SS"]`, `["GENED_ARTS"]`, `["WRITING"]`), and populate `attributes` across all 20 courses in `server/initialCourses.js` (and `FALLBACK_CATALOG` in `client/src/App.jsx`).
2. Optionally add `department` (`DataTypes.STRING`, `allowNull: true`) or standardize on deriving `department` and `level` from canonical `Catalog Course` codes via shared helpers when not explicitly overridden.
3. Pass any new fields through `GET /api/courses`, `POST /api/courses`, and `PUT /api/courses/:id` in `server/index.js`.

---

## 3. Representation of `Transfer Course`s, `Course Equivalency`, & `Requirement Waiver`s

### 3.1 `Schedule` & `Schedule Snapshot` JSON (`client/src/utils/scheduleMigration.js`)
- **Client `Schedule` state** (`createEmptySchedule`, lines 1-6):
  ```js
  {
    transferCourses: [], // Transfer Credits Section
    years: [             // 4 academic years × 3 terms (Fall, Spring, Summer)
      [[], [], []],
      [[], [], []],
      [[], [], []],
      [[], [], []]
    ]
  }
  ```
  Persisted in `localStorage` under `'course_scheduler_data'` (`client/src/App.jsx:40,74`).
- **`Schedule Snapshot` JSON** (`createScheduleSnapshot`, `SNAPSHOT_SCHEMA_VERSION = 1`, lines 330-350):
  ```json
  {
    "schemaVersion": 1,
    "exportedAt": "2026-12-01T...",
    "studentName": "Student",
    "transferCourses": [ ... ],
    "years": [ [ [ ... ], [ ... ], [ ... ] ], ... ]
  }
  ```
  `migrateSchedule()` (lines 28-54) spreads `{ ...c, credits: Number(c.credits) || 0 }` on every course object in both `transferCourses` and `years`, so all extra course-level properties (`isTransfer`, `institution`, `satisfiesCourse`, `description`, `isWaived`) survive export/import round-trips intact.

### 3.2 `Transfer Course` (`client/src/components/AddTransferCourseDialog.jsx:40-48`, `TransferCreditsSection.jsx:49`)
A `Transfer Course` is stored in `schedule.transferCourses` (or optionally in a specific `[year, term]` inside `schedule.years`) with shape:
```js
{
  code: "AP-CALC",              // uppercased, trimmed
  name: "AP Calculus BC",
  credits: 1,                   // Number (step 0.25)
  institution: "College Board", // optional string
  satisfiesCourse: "MATH101",   // Course Equivalency target code, or null
  description: "",              // optional string
  isTransfer: true              // boolean marker
}
```

### 3.3 `Course Equivalency` (`satisfiesCourse`)
- Represented as a single nullable string field `satisfiesCourse` on a `Transfer Course` object (not a separate lookup table or array).
- **Current consumers**:
  1. `AvailableCourses.jsx:18-23`: adds `course.satisfiesCourse` to `placedCodes` so the equivalent `Catalog Course` is hidden from the available courses list.
  2. `requirementEngine.js` (`getAvailableCourseCodes`, lines 126-129 & 154-157): adds both `tc.code` and `tc.satisfiesCourse` (canonicalized) to the satisfied-codes `Set` for `Prerequisite` / `Corequisite` checks.
  3. `scheduleMigration.js` (`findCourseInSchedule`, lines 291-293): matches `transferCourses` by `code` or `satisfiesCourse`.
- **Degree Audit implication**: A `Transfer Course` with `satisfiesCourse: "MATH101"` carries its *own* `credits` (which may differ from the catalog course's credits) and has no `attributes`, `department`, or `level` of its own. The `Degree Audit` engine will need to resolve `satisfiesCourse` against the `Catalog Course` catalog to inherit catalog attributes/department/level, and define how unmapped `Transfer Course`s (`satisfiesCourse: null`) count toward total credits or elective groups.

### 3.4 `Requirement Waiver` (`isWaived`)
- Represented as a boolean `isWaived` flag on individual scheduled course objects inside `schedule.years[y][t]` (or `schedule.transferCourses`), toggled via `toggleCourseWaiver(schedule, courseCode)` (`scheduleMigration.js:371-392`) and `handleToggleWaiver` (`App.jsx:171-185`).
- **Scope**: Currently applies **only** to `Prerequisite` and `Corequisite` satisfaction on that scheduled course (`evaluateDNF(req, codes, isWaived)` in `requirementEngine.js:52,217-219`). There is no `Degree Audit` / `Requirement Group` waiver structure in `Schedule` or `Schedule Snapshot` JSON yet.
