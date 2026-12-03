// Variant A: Top-Tab Workspace Switch (Schedule | Degree Audit) + Header Pill + Filterable Left Catalog
import { useState, useMemo } from 'react'
import Year from '../components/Year'
import AvailableCourses from '../components/AvailableCourses'
import TransferCreditsSection from '../components/TransferCreditsSection'
import { PROTOTYPE_DEGREE_PROGRAMS, doesCourseMatchGroup } from './prototypeData'

export default function VariantA({
  audit,
  selectedProgramIds,
  onToggleProgram,
  onToggleWaiveGroup,
  onSubstituteCourse,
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
  const [activeTab, setActiveTab] = useState('schedule') // 'schedule' | 'audit'
  const [activeGroupFilter, setActiveGroupFilter] = useState(null) // { programName, group }
  const [subTarget, setSubTarget] = useState(null) // { programId, groupId }

  const filteredCatalog = useMemo(() => {
    if (!activeGroupFilter) return catalog
    return catalog.filter((c) => doesCourseMatchGroup(c, activeGroupFilter.group))
  }, [catalog, activeGroupFilter])

  const statusIsReady = audit.overallStatus === 'Graduation Ready'

  return (
    <div className="app-container">
      <nav className="top-nav">
        <div className="proto-nav-left">
          <h1>Course Scheduler</h1>
          <div className="proto-tabs" role="tablist" aria-label="Workspace View">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'schedule'}
              className={`proto-tab ${activeTab === 'schedule' ? 'active' : ''}`}
              onClick={() => setActiveTab('schedule')}
            >
              4-Year Schedule
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'audit'}
              className={`proto-tab ${activeTab === 'audit' ? 'active' : ''}`}
              onClick={() => setActiveTab('audit')}
            >
              Degree Audit
            </button>
          </div>
        </div>

        <button
          type="button"
          className={`proto-header-pill ${statusIsReady ? 'ready' : 'remaining'}`}
          onClick={() => setActiveTab(activeTab === 'audit' ? 'schedule' : 'audit')}
          title="Click to toggle Degree Audit"
        >
          <span className="proto-pill-dot" />
          <span>
            {audit.satisfiedGroups}/{audit.totalGroups} groups · {totalCredits} cr ·{' '}
            <strong>{audit.overallStatus}</strong>
          </span>
        </button>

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
          {activeGroupFilter && (
            <div className="proto-catalog-filter-banner">
              <div>
                <span className="proto-filter-kicker">Filtering for requirement</span>
                <strong>{activeGroupFilter.group.name}</strong>
              </div>
              <button
                type="button"
                className="proto-mini-btn"
                onClick={() => setActiveGroupFilter(null)}
              >
                Clear
              </button>
            </div>
          )}
          <AvailableCourses
            onSelectCourse={onSelectCourse}
            onOpenAddTransferCourse={onOpenAddTransfer}
            courseList={filteredCatalog}
            schedule={allScheduledCourses}
            isReadOnly={isReadOnly}
          />
        </div>

        {activeTab === 'schedule' ? (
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
        ) : (
          <div className="proto-audit-workspace">
            <div className="proto-audit-toolbar">
              <div>
                <h2>Degree Audit</h2>
                <p className="proto-muted">
                  {audit.hasMajor
                    ? 'Evaluated reactively against your Transfer Credits and 4-year Schedule.'
                    : 'Select at least one Major to reach Graduation Ready.'}
                </p>
              </div>
              <div className="proto-program-toggles">
                {PROTOTYPE_DEGREE_PROGRAMS.map((prog) => {
                  const selected = selectedProgramIds.includes(prog.id)
                  return (
                    <button
                      key={prog.id}
                      type="button"
                      disabled={isReadOnly || prog.isDefault}
                      className={`proto-prog-chip ${selected ? 'selected' : ''}`}
                      onClick={() => onToggleProgram(prog.id)}
                      title={prog.isDefault ? 'Default GenEd program' : 'Toggle program'}
                    >
                      {selected ? '✓ ' : '+ '}
                      {prog.name} <span className="proto-type-tag">{prog.type}</span>
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="proto-a-programs-grid">
              {audit.programs.map((program) => (
                <section key={program.id} className="proto-a-program-card">
                  <header className="proto-a-program-header">
                    <div>
                      <span className="proto-type-tag">{program.type}</span>
                      <h3>{program.name}</h3>
                    </div>
                    <span className={`proto-status-badge ${program.isComplete ? 'satisfied' : 'remaining'}`}>
                      {program.satisfiedCount}/{program.totalGroups} satisfied
                    </span>
                  </header>

                  <div className="proto-a-groups-list">
                    {program.groups.map((group) => (
                      <div key={group.id} className={`proto-group-row status-${group.status}`}>
                        <div className="proto-group-main">
                          <div className="proto-group-title-row">
                            <strong>{group.name}</strong>
                            <span className={`proto-status-badge ${group.status}`}>
                              {group.status === 'waived'
                                ? 'Waived'
                                : group.status === 'satisfied'
                                ? 'Satisfied'
                                : group.progressLabel}
                            </span>
                          </div>

                          {group.matchedCourses.length > 0 && (
                            <div className="proto-matched-chips">
                              {group.matchedCourses.map((c) => (
                                <span key={c.code} className="proto-course-chip">
                                  {c.code} ({c.source})
                                </span>
                              ))}
                            </div>
                          )}

                          {group.status === 'remaining' && group.missingItems.length > 0 && (
                            <p className="proto-missing-text">
                              Remaining: {group.missingItems.join(', ')}
                            </p>
                          )}
                        </div>

                        <div className="proto-group-actions">
                          {group.status === 'remaining' && group.primitive !== 'total_credits' && (
                            <button
                              type="button"
                              className="proto-mini-btn primary"
                              onClick={() => setActiveGroupFilter({ programName: program.name, group })}
                            >
                              Filter Catalog
                            </button>
                          )}
                          {!isReadOnly && (
                            <>
                              <button
                                type="button"
                                className="proto-mini-btn"
                                onClick={() => onToggleWaiveGroup(program.id, group.id)}
                              >
                                {group.isWaived ? 'Unwaive' : 'Waive'}
                              </button>
                              {group.status === 'remaining' && allScheduledCourses.length > 0 && (
                                <button
                                  type="button"
                                  className="proto-mini-btn"
                                  onClick={() =>
                                    setSubTarget(
                                      subTarget?.groupId === group.id ? null : { programId: program.id, groupId: group.id }
                                    )
                                  }
                                >
                                  Substitute
                                </button>
                              )}
                            </>
                          )}
                        </div>

                        {subTarget?.programId === program.id && subTarget?.groupId === group.id && (
                          <div className="proto-sub-picker">
                            <span>Apply scheduled course as substitution:</span>
                            <select
                              defaultValue=""
                              onChange={(e) => {
                                if (e.target.value) {
                                  onSubstituteCourse(program.id, group.id, e.target.value)
                                  setSubTarget(null)
                                }
                              }}
                            >
                              <option value="" disabled>
                                Choose course...
                              </option>
                              {allScheduledCourses.map((c) => (
                                <option key={c.code} value={c.code}>
                                  {c.code} — {c.name}
                                </option>
                              ))}
                            </select>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
