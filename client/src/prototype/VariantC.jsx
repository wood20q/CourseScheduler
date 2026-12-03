// Variant C: Bottom Split-Pane Checklist + Compact Status Badge + Catalog Filter Chips
import { useState, useMemo } from 'react'
import Year from '../components/Year'
import AvailableCourses from '../components/AvailableCourses'
import TransferCreditsSection from '../components/TransferCreditsSection'
import { PROTOTYPE_DEGREE_PROGRAMS, doesCourseMatchGroup } from './prototypeData'

export default function VariantC({
  audit,
  selectedProgramIds,
  onToggleProgram,
  onToggleWaiveGroup,
  displayedSchedule,
  enrichedYears,
  allScheduledCourses,
  catalog,
  totalCredits,
  displayedStudentName,
  setStudentName,
  isReadOnly,
  onOpenIO,
  onSelectCourse,
  onOpenAddTransfer,
  onCourseClick,
  onInspectRequirement,
  readOnlyBanner,
}) {
  const [paneOpen, setPaneOpen] = useState(true)
  const [focusedProgramId, setFocusedProgramId] = useState('cs-major')
  const [catalogChip, setCatalogChip] = useState('all') // 'all' | 'unmet' | <programId>

  const focusedProgram =
    audit.programs.find((p) => p.id === focusedProgramId) || audit.programs[0]

  const filteredCatalog = useMemo(() => {
    if (catalogChip === 'all') return catalog
    if (catalogChip === 'unmet') {
      const unmet = audit.programs.flatMap((p) =>
        p.groups.filter((g) => g.status === 'remaining' && g.primitive !== 'total_credits')
      )
      return catalog.filter((c) => unmet.some((g) => doesCourseMatchGroup(c, g)))
    }
    const prog = audit.programs.find((p) => p.id === catalogChip)
    if (!prog) return catalog
    const groups = prog.groups.filter((g) => g.primitive !== 'total_credits')
    return catalog.filter((c) => groups.some((g) => doesCourseMatchGroup(c, g)))
  }, [catalog, catalogChip, audit])

  return (
    <div className="app-container">
      <nav className="top-nav">
        <div className="proto-nav-left">
          <h1>Course Scheduler</h1>
          <p>Total Credits: {totalCredits}</p>
          <span className={`proto-status-badge ${audit.overallStatus === 'Graduation Ready' ? 'satisfied' : 'remaining'}`}>
            {audit.overallStatus} ({audit.satisfiedGroups}/{audit.totalGroups})
          </span>
          <button
            type="button"
            className="proto-mini-btn primary"
            onClick={() => setPaneOpen((o) => !o)}
          >
            {paneOpen ? 'Hide Audit ▾' : 'Show Audit ▴'}
          </button>
        </div>

        <div className="navUserSection">
          <label htmlFor="studentNameInput" className="studentNameLabel">
            Student Name:
          </label>
          <input
            id="studentNameInput"
            type="text"
            className="studentNameInput"
            value={displayedStudentName}
            disabled={isReadOnly}
            onChange={(e) => setStudentName(e.target.value)}
            placeholder="Student Name"
          />
          <button type="button" className="btn-schedule-io" onClick={onOpenIO}>
            Import / Export
          </button>
        </div>
      </nav>

      {readOnlyBanner}

      <main className="main-container">
        <div className="availableCourses">
          <div className="proto-c-chips" role="group" aria-label="Filter catalog by degree">
            <button
              type="button"
              className={`proto-c-chip ${catalogChip === 'all' ? 'active' : ''}`}
              onClick={() => setCatalogChip('all')}
            >
              All
            </button>
            <button
              type="button"
              className={`proto-c-chip ${catalogChip === 'unmet' ? 'active' : ''}`}
              onClick={() => setCatalogChip('unmet')}
            >
              Unmet
            </button>
            {audit.programs.map((p) => (
              <button
                key={p.id}
                type="button"
                className={`proto-c-chip ${catalogChip === p.id ? 'active' : ''}`}
                onClick={() => setCatalogChip(p.id)}
              >
                {p.type === 'gened' ? 'GenEd' : p.name.split(' ').slice(-1)[0]}
              </button>
            ))}
          </div>
          <AvailableCourses
            onSelectCourse={onSelectCourse}
            onOpenAddTransferCourse={onOpenAddTransfer}
            courseList={filteredCatalog}
            schedule={allScheduledCourses}
            isReadOnly={isReadOnly}
          />
        </div>

        <div className="proto-c-right-column">
          <div className={`scheduleWrapper ${paneOpen ? 'proto-c-split-top' : ''}`}>
            <TransferCreditsSection
              transferCourses={displayedSchedule.transferCourses || []}
              onAddClick={onOpenAddTransfer}
              onCourseClick={onCourseClick}
              isReadOnly={isReadOnly}
            />
            <div className="scheduleArea">
              {enrichedYears.map((year, i) => (
                <Year
                  key={i}
                  yearNumber={i + 1}
                  yearList={year}
                  onCourseClick={onCourseClick}
                  onInspectRequirement={onInspectRequirement}
                />
              ))}
            </div>
          </div>

          {paneOpen && (
            <section className="proto-c-bottom-pane" aria-label="Degree Audit Split Pane">
              <div className="proto-c-programs-rail">
                <div className="proto-c-rail-title">Programs</div>
                {PROTOTYPE_DEGREE_PROGRAMS.map((prog) => {
                  const evalProg = audit.programs.find((p) => p.id === prog.id)
                  const selected = Boolean(evalProg)
                  const focused = focusedProgram?.id === prog.id
                  return (
                    <div
                      key={prog.id}
                      className={`proto-c-prog-card ${focused ? 'focused' : ''} ${selected ? 'selected' : ''}`}
                    >
                      <button
                        type="button"
                        className="proto-c-prog-select"
                        disabled={!selected}
                        onClick={() => setFocusedProgramId(prog.id)}
                      >
                        <strong>{prog.name}</strong>
                        <span>
                          {selected
                            ? `${evalProg.satisfiedCount}/${evalProg.totalGroups} groups`
                            : 'Not selected'}
                        </span>
                      </button>
                      {!prog.isDefault && !isReadOnly && (
                        <button
                          type="button"
                          className="proto-mini-btn"
                          onClick={() => {
                            onToggleProgram(prog.id)
                            if (!selected) setFocusedProgramId(prog.id)
                          }}
                        >
                          {selected ? 'Remove' : '+ Add'}
                        </button>
                      )}
                    </div>
                  )
                })}
              </div>

              <div className="proto-c-groups-table-wrap">
                {focusedProgram && (
                  <table className="proto-c-table">
                    <thead>
                      <tr>
                        <th>Requirement Group</th>
                        <th>Status</th>
                        <th>Applied Courses</th>
                        <th>Remaining / Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {focusedProgram.groups.map((g) => (
                        <tr key={g.id} className={`status-${g.status}`}>
                          <td>
                            <strong>{g.name}</strong>
                          </td>
                          <td>
                            <span className={`proto-status-badge ${g.status}`}>
                              {g.status === 'waived'
                                ? 'Waived'
                                : g.status === 'satisfied'
                                ? 'Satisfied'
                                : g.progressLabel}
                            </span>
                          </td>
                          <td>
                            {g.matchedCourses.length > 0 ? (
                              <div className="proto-matched-chips">
                                {g.matchedCourses.map((c) => (
                                  <span key={c.code} className="proto-course-chip">
                                    {c.code}
                                  </span>
                                ))}
                              </div>
                            ) : (
                              <span className="proto-muted">—</span>
                            )}
                          </td>
                          <td>
                            <div className="proto-c-action-cell">
                              {g.status === 'remaining' && g.missingItems.length > 0 && (
                                <span className="proto-missing-text">{g.missingItems.join(', ')}</span>
                              )}
                              {g.status === 'remaining' && g.primitive !== 'total_credits' && (
                                <button
                                  type="button"
                                  className="proto-mini-btn primary"
                                  onClick={() => setCatalogChip(focusedProgram.id)}
                                >
                                  Show in Catalog
                                </button>
                              )}
                              {!isReadOnly && (
                                <button
                                  type="button"
                                  className="proto-mini-btn"
                                  onClick={() => onToggleWaiveGroup(focusedProgram.id, g.id)}
                                >
                                  {g.isWaived ? 'Unwaive' : 'Waive'}
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </section>
          )}
        </div>
      </main>
    </div>
  )
}
