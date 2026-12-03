// Variant D: Refined Variant B — True centered header modules (Total Credits + Program Chips + Drawer Toggle) + Right Drawer
import { useState, useMemo } from 'react'
import Year from '../components/Year'
import AvailableCourses from '../components/AvailableCourses'
import TransferCreditsSection from '../components/TransferCreditsSection'
import { PROTOTYPE_DEGREE_PROGRAMS, doesCourseMatchGroup } from './prototypeData'

export default function VariantD({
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
  const [drawerOpen, setDrawerOpen] = useState(true)
  const [expandedPrograms, setExpandedPrograms] = useState(() => new Set(['gened-core', 'cs-major']))
  const [neededOnly, setNeededOnly] = useState(false)

  const catalogByCode = useMemo(() => {
    const m = new Map()
    catalog.forEach((c) => m.set(c.code.toUpperCase(), c))
    return m
  }, [catalog])

  const unmetGroups = useMemo(() => {
    const list = []
    audit.programs.forEach((p) => {
      p.groups.forEach((g) => {
        if (g.status === 'remaining' && g.primitive !== 'total_credits') {
          list.push({ programName: p.name, group: g })
        }
      })
    })
    return list
  }, [audit])

  const filteredCatalog = useMemo(() => {
    if (!neededOnly) return catalog
    return catalog.filter((c) => unmetGroups.some(({ group }) => doesCourseMatchGroup(c, group)))
  }, [catalog, neededOnly, unmetGroups])

  const toggleExpand = (id) => {
    setExpandedPrograms((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  return (
    <div className="app-container">
      <nav className="top-nav proto-d-top-nav">
        <div className="proto-d-nav-left">
          <h1>Course Scheduler</h1>
        </div>

        <div className="proto-d-nav-center">
          <span className="proto-d-total-credits">
            Total Credits: <strong>{totalCredits}</strong>
          </span>

          <div className="proto-b-header-chips">
            {audit.programs.map((p) => (
              <button
                key={p.id}
                type="button"
                className={`proto-b-mini-chip ${p.isComplete ? 'ready' : 'remaining'}`}
                onClick={() => {
                  setDrawerOpen(true)
                  setExpandedPrograms((prev) => new Set(prev).add(p.id))
                }}
              >
                <span>{p.name}</span>
                <strong>
                  {p.satisfiedCount}/{p.totalGroups}
                </strong>
              </button>
            ))}
            <button
              type="button"
              className={`proto-b-drawer-toggle ${drawerOpen ? 'open' : ''}`}
              onClick={() => setDrawerOpen((o) => !o)}
            >
              {drawerOpen ? 'Hide Audit ▸' : '◂ Degree Audit'}
            </button>
          </div>
        </div>

        <div className="navUserSection proto-d-nav-right">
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

      <main className={`main-container ${drawerOpen ? 'proto-b-main-with-drawer' : ''}`}>
        <div className="availableCourses">
          <div className="proto-b-catalog-toggle">
            <label className="proto-checkbox-label">
              <input
                type="checkbox"
                checked={neededOnly}
                onChange={(e) => setNeededOnly(e.target.checked)}
              />
              <span>Needed for Degree ({unmetGroups.length} open)</span>
            </label>
          </div>
          <AvailableCourses
            onSelectCourse={onSelectCourse}
            onOpenAddTransferCourse={onOpenAddTransfer}
            courseList={filteredCatalog}
            schedule={allScheduledCourses}
            isReadOnly={isReadOnly}
          />
        </div>

        <div className="scheduleWrapper">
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

        {drawerOpen && (
          <aside className="proto-b-drawer" aria-label="Degree Audit Drawer">
            <div className="proto-b-drawer-header">
              <div>
                <h2>Degree Audit</h2>
                <span className={`proto-status-badge ${audit.overallStatus === 'Graduation Ready' ? 'satisfied' : 'remaining'}`}>
                  {audit.overallStatus}
                </span>
              </div>
              <button
                type="button"
                className="proto-mini-btn"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close Audit Drawer"
              >
                ✕
              </button>
            </div>

            <div className="proto-b-program-picker">
              {PROTOTYPE_DEGREE_PROGRAMS.map((prog) => {
                const selected = selectedProgramIds.includes(prog.id)
                return (
                  <button
                    key={prog.id}
                    type="button"
                    disabled={isReadOnly || prog.isDefault}
                    className={`proto-prog-chip small ${selected ? 'selected' : ''}`}
                    onClick={() => onToggleProgram(prog.id)}
                  >
                    {selected ? '✓ ' : '+ '}
                    {prog.name}
                  </button>
                )
              })}
            </div>

            <div className="proto-b-accordions">
              {audit.programs.map((program) => {
                const isOpen = expandedPrograms.has(program.id)
                return (
                  <div key={program.id} className="proto-b-accordion">
                    <button
                      type="button"
                      className="proto-b-accordion-trigger"
                      onClick={() => toggleExpand(program.id)}
                    >
                      <span>
                        {isOpen ? '▾ ' : '▸ '}
                        <strong>{program.name}</strong>
                      </span>
                      <span className={`proto-status-badge ${program.isComplete ? 'satisfied' : 'remaining'}`}>
                        {program.satisfiedCount}/{program.totalGroups}
                      </span>
                    </button>

                    {isOpen && (
                      <div className="proto-b-accordion-body">
                        {program.groups.map((group) => (
                          <div key={group.id} className={`proto-b-group status-${group.status}`}>
                            <div className="proto-group-title-row">
                              <span>{group.name}</span>
                              <span className={`proto-status-badge ${group.status}`}>
                                {group.status === 'waived'
                                  ? 'Waived'
                                  : group.status === 'satisfied'
                                  ? '✓'
                                  : group.progressLabel}
                              </span>
                            </div>

                            {group.matchedCourses.length > 0 && (
                              <div className="proto-matched-chips">
                                {group.matchedCourses.map((c) => (
                                  <span key={c.code} className="proto-course-chip">
                                    {c.code}
                                  </span>
                                ))}
                              </div>
                            )}

                            {group.status === 'remaining' && (
                              <div className="proto-b-quick-adds">
                                {group.missingItems.slice(0, 3).map((item) => {
                                  const firstCode = item.split(' or ')[0].trim()
                                  const catCourse = catalogByCode.get(firstCode)
                                  if (!catCourse) return null
                                  return (
                                    <button
                                      key={item}
                                      type="button"
                                      disabled={isReadOnly}
                                      className="proto-mini-btn primary"
                                      onClick={() => onSelectCourse(catCourse)}
                                      title={`Add ${catCourse.code} to schedule`}
                                    >
                                      + {item}
                                    </button>
                                  )
                                })}
                                {!isReadOnly && (
                                  <button
                                    type="button"
                                    className="proto-mini-btn"
                                    onClick={() => onToggleWaiveGroup(program.id, group.id)}
                                  >
                                    Waive
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </aside>
        )}
      </main>
    </div>
  )
}
