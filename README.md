# CourseScheduler 🎓

CourseScheduler is an interactive, modern degree planner designed for university students to effortlessly organize, customize, and track their academic journey across pre-college transfer credits and four academic years.

Built with a responsive Catppuccin Mocha theme, CourseScheduler provides a unified interface to record transfer coursework, establish course equivalencies, browse available catalog courses, place classes across 12 academic terms, monitor fractional credit totals in real time, and export/import complete degree plans for safe archiving and sharing.

---

## 📸 Visual Tour

### 1. Main Dashboard & Degree Planner
View your complete academic trajectory—including a dedicated **Pre-College / Transfer Credits Section** above Year 1 and the 12-term 4-year grid—with live total credit calculations and an available catalog sidebar.

![Main Dashboard](docs/screenshots/01-overview.png)

---

### 2. Live Course Search & Dynamic Equivalency Filtering
Search for courses by code or title. Courses already placed on the schedule—or fulfilled through transfer course equivalencies—are automatically filtered out to prevent duplicate enrollments.

![Search and Filtering](docs/screenshots/02-search-filter.png)

---

### 3. Adding Catalog Courses to Terms
Click **Add Course to Schedule** on any available catalog course card to select your target Academic Year (1–4) and Term (1–3).

![Add Course Dialog](docs/screenshots/03-add-course-dialog.png)

---

### 4. Adding Transfer Courses & Course Equivalency Articulation
Click **+ Add Transfer Course** to record external coursework (AP exams, dual enrollment, or college transfers). Enter Course Code, Title, Credits (with `0.25`, `0.5`, `0.75` fractional support), Originating Institution, Notes, and map it to an equivalent home Catalog Course via a searchable dropdown.

![Add Transfer Course Dialog](docs/screenshots/04-add-transfer-course-dialog.png)

---

### 5. Managing & Inline Editing Placed Courses
Click any course card on your board to inspect full course details, move courses between the pre-college section and academic terms, or delete them with an explicit confirmation step (`Yes, Remove Course`). For transfer courses, click **Edit Details** to open the dedicated inline edit view and update titles, credits, institutions, descriptions, or satisfied courses.

![Manage Course Dialog](docs/screenshots/05-manage-course-dialog.png)

---

### 6. Degree Plan Backups, Import & Reset
Open the **Import / Export** dialog to download a personalized **Schedule Snapshot** (`.json` with student attribution and metadata), preview a shared snapshot in **Read-Only Mode** or adopt it into your workspace, or reset your planner to empty.

![Import / Export Dialog](docs/screenshots/06-import-export-dialog.png)

---

### 7. Prerequisite & Corequisite Validation with Requirement Waivers
Courses are evaluated in real time against prerequisite and corequisite rules. Out-of-sequence courses display an **Unsatisfied Requirement Flag**—click it to open the **Requirement Audit** modal, inspect missing requirements, and apply or revoke an advisor **Requirement Waiver**.

![Requirement Audit and Waiver](docs/screenshots/07-requirement-waiver.png)

---

### 8. Schedule Snapshot Sharing & Read-Only Mode
Open a classmate's or advisee's **Schedule Snapshot** (`.json`) via **View Read-Only** to inspect their complete plan—including their **Student Name**, **Transfer Credits Section**, and **Unsatisfied Requirement Flag**s—without touching your own saved `localStorage` schedule. Adopt a copy anytime with **Import as My Schedule**, or return to your own plan with **Exit Read-Only**.

![Read-Only Schedule Sharing](docs/screenshots/08-readonly-sharing.png)

---

### 9. Degree Audit Drawer & Graduation Progress Tracking
Click any **Degree Program** progress chip or the **Degree Audit** toggle in the centered header to dock the collapsible right-hand **Degree Audit** drawer beside your 4-year grid. Select `gened`, `major`, and `minor` templates, monitor **Requirement Group** progress and **Graduation Ready** status, add unmet courses inline with `+ <Course>`, apply advisor **Degree Requirement Override**s (**Waive** or **Substitute**), and toggle **Needed for Degree** in the sidebar to narrow the catalog to courses you still need.

![Degree Audit Drawer](docs/screenshots/09-degree-audit-drawer.png)

---

### 10. Requirement Satisfaction Badges, Program Filters & Tooltips
Every scheduled course and eligible **Catalog Course** displays color-coded **Requirement Satisfaction Badge**s showing which selected **Degree Program**s (`gened`, `major`, or `minor`) it satisfies. Compact **Term** cards render up to two abbreviated badges, a **`+N`** overflow pill, and a right-edge program color rail, while hover/focus tooltips and pinnable **`+N`** popovers detail the matched **Requirement Group**s (including `(via substitution)`). Click any badge to jump directly to that **Degree Program** in the **Degree Audit** drawer, or use the multi-select **Degree Program** filter chips in the sidebar when tracking two or more programs.

![Requirement Satisfaction Badges](docs/screenshots/10-requirement-badges.png)

---

## ✨ Features

- **Pre-College Transfer Credits Section:** Dedicated container positioned above Year 1 for AP exams, IB credits, and high school dual-enrollment coursework.
- **Course Equivalency Articulation:** Map transfer credits to specific home catalog courses, automatically fulfilling prerequisites and hiding satisfied courses from the catalog.
- **Fractional Credits Support:** Full precision for `0.25`, `0.5`, `0.75`, and whole credit values with exact floating-point rounding.
- **4-Year Term Grid:** 12 structured terms organized into 4 academic years (Terms 1, 2, and 3).
- **Dynamic Credit Tracker:** Real-time aggregation of total credits across both pre-college transfer credits and 4-year coursework.
- **Available Courses Catalog:** Backed by an SQLite database with instant live search and dynamic articulation filtering.
- **Complete Course Lifecycle Management:** Add, inspect, edit inline, move across any term or pre-college section, and remove courses with confirmation prompts.
- **Pure Client-Side Persistence:** Degree plans automatically persist in browser `localStorage`, ensuring progress is private and never lost across reloads.
- **Prerequisite & Corequisite Validation:** Real-time DNF requirement evaluation across pre-college transfer credits and 12 academic terms, surfacing **Unsatisfied Requirement Flag**s on out-of-sequence courses.
- **Advisor Requirement Waivers:** Inspect missing prerequisites or corequisites in the **Requirement Audit** modal and apply or revoke explicit **Requirement Waiver**s.
- **Degree Program Templates & Degree Audit:** Select pre-defined `gened`, `major`, and `minor` **Degree Program** templates (`gened-core`, `cs-major`, `math-major`, `ds-major`, `cs-minor`, `math-minor`) served via `/api/programs` and evaluate `all_of` (including inline OR), `pick_from`, `filter_credits`, and `total_credits` **Requirement Group**s reactively against your **Schedule**—including **Transfer Course** **Course Equivalency** attributes and intra-program double-counting rules.
- **Degree Requirement Overrides (`Waive` & `Substitute`):** Record graduation-level waivers on **Requirement Group**s or `all_of` course slots, or substitute an alternate scheduled **Catalog Course** or **Transfer Course** directly from the **Degree Audit** drawer.
- **Needed for Degree Filter & Quick-Adds:** Narrow the available **Catalog Course** sidebar to courses matching open **Requirement Group**s, or click inline `+ <Course>` buttons inside the **Degree Audit** drawer to schedule missing requirements.
- **Requirement Satisfaction Badges & Multi-Surface Cards:** Display color-coded **Requirement Satisfaction Badge**s on **Available Courses** (`shortName` pills), the **Transfer Credits Section** (`shortName` pills), and compact **Term** cards (up to two `abbr` pills, a **`+N`** overflow pill, and an `aria-hidden` right-edge color rail). Reflects active **Degree Audit** attribution—including **Degree Requirement Override** substitutions and **Course Equivalency** articulation.
- **Badge Tooltips & Drawer Deep-Linking:** Hover or focus any **Requirement Satisfaction Badge** for a portal tooltip listing matching **Degree Program**s and **Requirement Group**s (including `(via substitution)`), click **`+N`** on compact **Term** cards to pin/toggle **More Matching Programs**, or click any program badge to open, expand, and scroll the **Degree Audit** drawer directly to that program (even in **Read-Only Mode**).
- **Degree Program Catalog Filter Chips:** When two or more **Degree Program**s are selected, toggle multi-select **Degree Program** filter chips in the sidebar (`OR` across selected chips, `AND` with text search and **Needed for Degree**) with a one-click **Clear filters** recovery state.
- **Schedule Snapshot Sharing & Read-Only Mode:** Edit your **Student Name** in the top bar, export portable `.json` **Schedule Snapshot**s (`schemaVersion: 2` with `exportedAt`, `studentName`, `degreePrograms`, `degreeOverrides`, and full schedule), and open shared snapshots in non-destructive **Read-Only Mode** without overwriting your saved `localStorage` plan.
- **Backward-Compatible JSON Import / Export:** Automatically upgrades legacy 4x3 array exports and legacy snapshots missing `studentName`.
- **Catppuccin Mocha Dark Theme:** Elegant dark palette with rounded schedule corners, clear typography, and focused modal dialogs.
- **Vercel Multi-Service Ready:** Configured with `vercel.json` to deploy both Vite frontend and Express backend as a unified project.

---

## 🚀 How to Use CourseScheduler

### 1. Adding a Transfer Course
1. Click **+ Add Transfer Course** at the top of the Available Courses sidebar (or **+ Add Transfer Credits** in the empty Pre-College container).
2. Enter the **Course Code** (e.g., `AP-CALC`), **Course Title** (e.g., `AP Calculus BC`), and **Credits** (e.g., `1` or `0.75`).
3. *(Optional)* Enter the **Originating Institution** (e.g., `College Board`) and notes.
4. *(Optional)* In **Satisfies Home Course**, use the filter input to search for and select the equivalent catalog course (e.g., `MATH101`) or choose **Unlisted Course Code...** to enter a custom home course code.
5. Select the **Target Location** (defaults to *Pre-College / Transfer Credits*, or choose any academic year term).
6. Click **Add Transfer Course**. The course appears with a **Transfer** badge, updates total credits, and hides any satisfied catalog course from the available list.

### 2. Adding a Catalog Course
1. Browse the **Available Courses** list in the sidebar or use the search box.
2. Click **Add Course to Schedule** on the course card.
3. Choose your target **Year** (Year 1 to Year 4) and **Term** (Term 1, 2, or 3).
4. Click **Add Course**.

### 3. Inspecting, Editing, and Moving Courses
1. Click directly on any course card in your schedule to view **Course Details**.
2. **To edit details (Transfer Courses):** Click **Edit Details**, update the title, credits, institution, satisfied course, or notes, and click **Save Changes** (or **Cancel Edit**).
3. **To move:** Select the new target section (Pre-College or any Year/Term) under **Move Course**, then click **Move Course**.
4. **To delete:** Click **Remove Course from Schedule**, then confirm with **Yes, Remove Course**. Any previously satisfied catalog course is immediately restored to the available courses list.

### 4. Backing Up and Exporting
1. Click the **Import / Export** button in the top navigation bar.
2. Under **Export Schedule**, click **Download Schedule (.json)**.
3. A clean JSON backup containing both your transfer credits and 4-year schedule will download to your computer.

### 5. Sharing, Viewing Read-Only, and Importing a Schedule Snapshot
1. Edit your **Student Name** directly in the top navigation bar (saved automatically to `localStorage` and embedded in exported **Schedule Snapshot**s).
2. Open the **Import / Export** dialog and under **Import Schedule**, click **Choose Schedule File (.json)** to select a snapshot (both new snapshot envelopes and legacy files are automatically validated and decoded).
3. Click **View Read-Only** to inspect the shared plan in memory without modifying your saved schedule—course details and **Unsatisfied Requirement Flag**s remain inspectable while all edits are disabled.
4. Click **Exit Read-Only** to return to your own schedule, or click **Import as My Schedule** (from either the dialog or the read-only banner) to adopt the snapshot into your workspace.

### 6. Auditing & Waiving Course Requirements
1. Out-of-sequence courses display an **Unsatisfied Requirement Flag** badge on their card.
2. Click the badge to open the **Requirement Audit** modal and inspect missing prerequisites or corequisites.
3. Click **Waive Requirements for this Course** (or **Revoke Requirement Waiver**) to grant or remove an advisor **Requirement Waiver**.

### 7. Tracking Graduation Progress with Degree Audit
1. Your default **General Education** (`gened-core`) **Degree Program** is automatically selected when you start a new schedule.
2. Click **Degree Audit** (or any program progress chip) in the top header to open the right-hand **Degree Audit** drawer.
3. Toggle one or more **major** or **minor** **Degree Program**s to track alongside General Education.
4. Expand any program accordion to inspect **Requirement Group** progress (`Satisfied`, `Waived`, or `Remaining`), matched course chips, inline `+ <Course>` quick-add buttons, and **Waive** / **Substitute** controls.
5. Toggle **Needed for Degree** in the left **Available Courses** sidebar to filter the catalog to courses that satisfy your remaining **Requirement Group**s.

### 8. Inspecting Requirement Satisfaction Badges & Filtering by Program
1. Select two or more **Degree Program**s (`gened`, `major`, `minor`) in the **Degree Audit** drawer to surface **Requirement Satisfaction Badge**s across your **Available Courses**, **Transfer Credits Section**, and **Term** cards.
2. Hover or focus any badge pill to preview matching **Degree Program** and **Requirement Group** details; on compact **Term** cards with three or more matches, click **`+N`** to pin or toggle the **More Matching Programs** popover (`Escape` or clicking outside dismisses it).
3. Click any individual **Requirement Satisfaction Badge** (including in **Read-Only Mode**) to open the **Degree Audit** drawer, expand that **Degree Program**, and scroll directly to its section.
4. Click one or more **Degree Program** filter chips beneath the sidebar search input—optionally combined with text search or **Needed for Degree**—to narrow available **Catalog Course**s, or click **Clear filters** if no courses match.

### 9. Resetting the Schedule
1. Open the **Import / Export** dialog.
2. Under **Reset Schedule**, click **Clear Entire Schedule**.
3. Confirm with **Yes, Clear Schedule** to reset both transfer credits and all academic terms to an empty state.

---

## 🏗️ Architecture & Design Decisions

CourseScheduler separates pure domain rules on the client from catalog persistence on the backend. Student **Schedule**s stay private in browser storage, while the server supplies shared **Catalog Course**s and **Degree Program** templates.

```mermaid
flowchart LR
    UI["React UI Components"] --> App["App.jsx + useScheduleSharing"]
    App --> Engine["Pure Domain Engines (requirementEngine, degreeAudit, scheduleMigration, badgeMeta)"]
    App --> Store["Browser localStorage & JSON Schedule Snapshots"]
    App --> API["Express API (/api/courses, /api/programs)"]
    API --> DB["SQLite + Sequelize Hooks (Fallback: initialCourses & degreePrograms)"]
```

### Design Patterns

- **Pure Domain Engine + Thin UI Components:** Prerequisite/corequisite DNF evaluation (`client/src/utils/requirementEngine.js`), **Degree Audit** evaluation and badge attribution (`client/src/utils/degreeAudit.js`), badge metadata mapping (`client/src/utils/badgeMeta.js`), and schedule transitions (`client/src/utils/scheduleMigration.js`) live in framework-agnostic modules. `App.jsx` memoizes derived views (`validationResult`, `degreeAudit`, `scheduleAttributionMap`, `catalogEligibilityMap`, `neededCodesByProgram`) and keeps presentational components stateless where practical.
- **Canonical DNF Boolean Representation:** Course prerequisites and corequisites use Disjunctive Normal Form (`Array<Array<string>>`) as a shared AST across SQLite `JSON` columns (`server/models/course.js`), server normalization (`server/courseUtils.js`), and client evaluation (`normalizeDNF` / `evaluateDNF`).
- **Strategy + Priority Consumption in `Degree Audit`:** `evaluateDegreeAudit()` evaluates four **Requirement Group** strategies (`all_of`, `pick_from`, `filter_credits`, `total_credits`) in fixed `GROUP_PRIORITY` order, threading `programConsumed` and `crossProgramConsumed` sets to enforce intra-program non-double-counting and **Degree Requirement Override** substitutions.
- **View-Model Enrichment via Coordinate Keys (`coordId`):** Rather than storing derived UI flags inside persisted **Schedule** JSON, `App.jsx` assigns deterministic coordinate IDs (`transfer-${cIdx}`, `term-${yIdx}-${tIdx}-${cIdx}`) when enriching `TransferCreditsSection`, `Term`, and `CourseCard` with requirement diagnostics and **Requirement Satisfaction Badge**s.
- **State Proxy Hook for Non-Destructive Read-Only Mode:** `useScheduleSharing` (`client/src/hooks/useScheduleSharing.js`) exposes `displayedSchedule`, `displayedStudentName`, `isReadOnly`, and `whenEditable(fn)` to swap an imported **Schedule Snapshot** in memory without overwriting the user's saved `localStorage` schedule.
- **Schema Adapter / Lazy Migration:** `migrateSchedule()` transparently upgrades legacy 4×3 term arrays (`years[4][3]`) to the modern `{ transferCourses, years, degreePrograms, degreeOverrides }` structure on initial load and file import.
- **Portal + Custom Event Coordination (`BadgeTooltipTrigger`):** Tooltips mount into `document.body` via `createPortal` so they aren't clipped by scrollable **Term** containers or sidebar `overflow` bounds, and broadcast a lightweight `window` custom event (`degree-badge-tooltip-open`) to dismiss sibling tooltips without lifting global tooltip state into `App.jsx`.
- **Sequelize Model Lifecycle Hooks:** `server/models/course.js` uses `beforeValidate`, `beforeSave`, and `beforeBulkCreate` hooks to canonicalize course codes, normalize boolean rules to DNF, verify catalog referential integrity, and reject prerequisite cycles while permitting **Mutual Corequisite** pairings.

### Technical Decisions & ADRs

Architecture Decision Records are documented under [`docs/adr/`](docs/adr/):

- **[ADR 0001 — Separate Transfer Credits Container and Schema Migration](docs/adr/0001-transfer-courses-and-pre-college-credits.md):** Models pre-college credit and **Course Equivalency** (`satisfiesCourse`) in a dedicated **Transfer Credits Section** above Year 1 instead of overloading a regular academic **Term**, while isolating student data in `localStorage` and `.json` **Schedule Snapshot**s.
- **[ADR 0002 — Catalog Requirements DNF Schema & Referential Validation](docs/adr/0002-catalog-requirements-dnf-and-validation.md):** Stores prerequisites/corequisites as `DataTypes.JSON` DNF arrays rather than normalized SQL join tables, paired with model hooks and `409 Conflict` checks on downstream dependents.
- **Audit-Driven Scheduled Badges vs. Catalog Eligibility Badges:** Placed **Transfer Course**s, term courses, and substituted courses render actual **Degree Audit** attribution (`buildCourseBadgeAttribution`), while unscheduled **Catalog Course**s compute potential matches (`getCatalogProgramEligibility`) against open and matching **Requirement Group**s.
- **Serverless-Resilient API Routing (`server/index.js` & `vercel.json`):** Supports both `/api/*` and bare `/*` paths to match Vercel service rewrites, and falls back to in-memory `initialCourses.js` reads if SQLite initialization fails in read-only deployment environments.

### Architecture Tradeoffs

| Technical Decision | Benefit | Tradeoff / Cost | Mitigation / Evolution Path |
| :--- | :--- | :--- | :--- |
| **Client-side `localStorage` persistence** | Zero auth complexity, full student privacy, instant offline edits | No automatic multi-device sync | Exportable `schemaVersion: 2` **Schedule Snapshot** `.json` files and **Read-Only Mode** |
| **JSON DNF columns instead of SQL join tables** | Single-query catalog fetches; identical rule format on client and server | No native SQL foreign keys or cascade deletes across referenced codes | Application-level Sequelize validation hooks + explicit `409 Conflict` dependency checks |
| **Greedy priority attribution (`GROUP_PRIORITY`) vs. global solver** | Fast (`O(courses × groups)`), deterministic, and easy to explain on cards and in tooltips | If one course qualifies for two non-double-counted groups in one program, priority order picks first rather than optimizing globally | Advisor **Degree Requirement Override**s (`Waive` / `Substitute`) let users assign explicit substitutions |
| **Static `server/degreePrograms.js` templates vs. DB table** | Version-controlled rule schemas with zero migration friction for nested groups | Editing or adding **Degree Program**s requires a code deployment | Move templates into a database table if an admin program-authoring UI is added |
| **SQLite + static seed fallback on Vercel** | Minimal local setup and single-repo `vercel.json` deployment | Local SQLite writes do not persist across stateless serverless cold starts | Swap Sequelize's SQLite dialect for managed Postgres for persistent production writes |

---

## 🛠️ Project Structure

```text
CourseScheduler/
├── client/                     # Vite + React frontend
│   ├── src/
│   │   ├── components/         # React components
│   │   │   ├── AddCourseDialog.jsx
│   │   │   ├── AddTransferCourseDialog.jsx
│   │   │   ├── AvailableCourses.jsx
│   │   │   ├── BadgeTooltipTrigger.jsx
│   │   │   ├── CourseCard.jsx
│   │   │   ├── DegreeAuditDrawer.jsx
│   │   │   ├── ImportExportDialog.jsx
│   │   │   ├── ManageCourseDialog.jsx
│   │   │   ├── RequirementFlag.jsx
│   │   │   ├── RequirementInspectorModal.jsx
│   │   │   ├── Term.jsx
│   │   │   ├── TransferCreditsSection.jsx
│   │   │   └── Year.jsx
│   │   ├── hooks/              # useScheduleSharing.js (student name & read-only snapshot state)
│   │   ├── services/           # scheduleApi.js (API client)
│   │   ├── utils/              # scheduleMigration.js, requirementEngine.js, degreeAudit.js & badgeMeta.js
│   │   ├── __tests__/          # Frontend test suite (Vitest + React Testing Library)
│   │   ├── App.jsx             # Root application component & state management
│   │   ├── index.css           # Catppuccin Mocha styling
│   │   └── main.jsx            # Entry point
│   ├── vite.config.js          # Vite config with API dev proxy
│   └── package.json
├── server/                     # Express.js backend
│   ├── models/                 # Sequelize models (course.js)
│   ├── __tests__/              # Backend test suite (Jest + Supertest)
│   ├── database.sqlite         # SQLite database file
│   ├── db.js                   # Sequelize connection & model initialization
│   ├── degreePrograms.js       # Pre-defined Degree Program templates (gened, major, minor)
│   ├── index.js                # Express app & API routes
│   ├── initialCourses.js       # Default catalog course seed data
│   ├── scheduleService.js      # Pure scheduling logic (add, remove, move)
│   ├── setup.js                # Database seeder script
│   └── package.json
├── docs/
│   ├── adr/                    # Architecture Decision Records
│   ├── agents/                 # Agent guidelines and tracker configurations
│   └── screenshots/            # UI screenshots for documentation
├── scripts/
│   └── take_screenshots.js     # Headless Chromium screenshot automation
├── AGENTS.md                   # Agent system instructions
├── GLOSSARY.md                 # Ubiquitous domain language & terminology
├── vercel.json                 # Vercel multi-service deployment configuration
└── README.md
```

---

## 💻 Local Setup & Development

### Prerequisites
- [Node.js](https://nodejs.org/) (v18, v20, or v22 recommended)
- `npm` (comes with Node.js)

### 1. Clone the Repository
```bash
git clone https://github.com/wood20q/CourseScheduler.git
cd CourseScheduler
```

### 2. Set Up the Backend
```bash
cd server
npm install

# Seed the SQLite database with initial courses (if needed)
npm run setup

# Start the Express server (runs on port 3000)
npm start
```

### 3. Set Up the Frontend
In a new terminal window:
```bash
cd client
npm install

# Start the Vite development server (runs on port 5173)
npm run dev
```

Open your browser at `http://localhost:5173`. Any API calls to `/api` are automatically proxied to the backend at `http://localhost:3000`.

---

## 🧪 Running Tests

### Frontend Tests (Vitest & React Testing Library)
```bash
cd client
npm test
```
Runs 155 tests across 19 test files covering **Requirement Satisfaction Badge** attribution, catalog program filtering, badge tooltips, drawer deep-linking, **Degree Audit** evaluation, **Degree Program** drawer & overrides, **Schedule Snapshot** v2 sharing and Read-Only Mode, schedule migration, prerequisite/corequisite validation, requirement waivers, transfer courses, course equivalency articulation, dynamic catalog filtering, inline editing, moving, deletion, and fractional credit handling.

### Backend Tests (Jest & Supertest)
```bash
cd server
npm test
```
Runs 177 comprehensive unit and integration tests across 9 test suites covering `Degree Program` endpoints, `Catalog Course` `attributes` validation/normalization, catalog requirement DNF validation, scheduling immutability, schema compatibility, error handling, edge cases, and boundary checks.

### Code Quality & Build Verification
```bash
# Frontend linter
cd client && npm run lint

# Frontend production build
cd client && npm run build
```

---

## 📷 Generating Screenshots

To re-generate all UI documentation screenshots:
```bash
# Build the client first
cd client && npm run build

# Run the screenshot automation script from the repository root
cd ..
node scripts/take_screenshots.js
```
The script boots the local services, drives a headless Chromium browser through each application flow, and outputs high-resolution screenshots to `docs/screenshots/`.

---

## ☁️ Deployment (Vercel)

The repository includes a top-level `vercel.json` configured for Vercel's multi-service architecture:
- `client` service: Deployed as a Vite single-page application.
- `server` service: Deployed as an Express serverless API.
- Top-level rewrites route `/api/(.*)` to the backend service and `/(.*)` to the frontend.
