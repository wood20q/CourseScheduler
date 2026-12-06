/* PROTOTYPE ONLY — Sub-shape A workspace rendering for variants A-D (#59) */
import { useState } from 'react'
import DegreeAuditDrawer from '../components/DegreeAuditDrawer'
import ProtoCourseCard from './ProtoCourseCard'
import { canonicalizeCode } from '../utils/requirementEngine'
import {
  calculateCredits,
  createTransferLocation,
  formatLocationLabel,
} from '../utils/scheduleMigration'
import { getProgramMeta } from './badgeAttribution'

function ProtoAvailableCourses({
  variant,
  courseList = [],
  onSelectCourse,
  onOpenAddTransferCourse,
  schedule = [],
  isReadOnly = false,
  neededCourseCodes = null,
  openGroupCount = 0,
  catalogBadgeMap,
  activePrograms = [],
}) {
  const [searchTerm, setSearchTerm] = useState('')
  const [onlyNeeded, setOnlyNeeded] = useState(false)

  const placedCodes = new Set(
    schedule.map((course) => course?.code?.toLowerCase().trim()).filter(Boolean)
  )
  schedule.forEach((course) => {
    if (course?.satisfiesCourse) {
      placedCodes.add(course.satisfiesCourse.toLowerCase().trim())
    }
  })

  const unplacedCourses = courseList.filter(
    (course) => course?.code && !placedCodes.has(course.code.toLowerCase().trim())
  )

  const displayedCourses = unplacedCourses.filter((course) => {
    if (onlyNeeded && neededCourseCodes && !neededCourseCodes.has(canonicalizeCode(course.code))) {
      return false
    }
    const term = searchTerm.toLowerCase().trim()
    return (
      (course.code && course.code.toLowerCase().includes(term)) ||
      (course.name && course.name.toLowerCase().includes(term))
    )
  })

  return (
    <>
      <div className="availableCoursesTop">
        <button
          type="button"
          className="btn-add-transfer-sidebar"
          disabled={isReadOnly}
          onClick={onOpenAddTransferCourse}
        >
          + Add Transfer Course
        </button>
        {neededCourseCodes && (
          <button
            type="button"
            className={`btn-needed-filter ${onlyNeeded ? 'active' : ''}`}
            aria-pressed={onlyNeeded}
            onClick={() => setOnlyNeeded((prev) => !prev)}
          >
            Needed for Degree ({openGroupCount})
          </button>
        )}
      </div>

      {variant === 'C' && activePrograms.length > 0 && (
        <div className="proto-C-legend" aria-label="Degree Program color legend">
          {activePrograms.map((prog) => {
            const meta = getProgramMeta(prog)
            return (
              <span key={prog.id} className="proto-C-legend-item">
                <span className="proto-C-dot" style={{ backgroundColor: meta.color }} />
                <span>{meta.shortName}</span>
              </span>
            )
          })}
        </div>
      )}

      {variant === 'D' && (
        <div className="proto-D-legend" aria-label="Badge style key">
          <span className="proto-D-legend-item">
            <span className="proto-D-kind-mark core" /> Core (all_of)
          </span>
          <span className="proto-D-legend-item">
            <span className="proto-D-kind-mark elective" /> Elective / Pool
          </span>
        </div>
      )}

      <form id="searchForm" onSubmit={(e) => e.preventDefault()}>
        <input
          id="searchBox"
          type="text"
          placeholder="Search courses..."
          aria-label="Search courses"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
        {searchTerm && (
          <button type="button" onClick={() => setSearchTerm('')}>
            Clear
          </button>
        )}
      </form>
      <div className="coursesList">
        {displayedCourses.length > 0 ? (
          displayedCourses.map((course) => (
            <ProtoCourseCard
              key={course.code}
              variant={variant}
              surface="catalog"
              course={course}
              badges={catalogBadgeMap.get(canonicalizeCode(course.code)) || []}
              onSelectCourse={onSelectCourse}
              isReadOnly={isReadOnly}
            />
          ))
        ) : (
          <p className="noCoursesFound">
            {searchTerm ? `No courses match "${searchTerm}"` : 'No more available courses'}
          </p>
        )}
      </div>
    </>
  )
}

function ProtoTransferCreditsSection({
  variant,
  transferCourses = [],
  scheduleBadgeMap,
  onAddClick,
  onCourseClick,
  isReadOnly = false,
}) {
  const totalTransferCredits = calculateCredits(transferCourses)
  const transferLocation = createTransferLocation()

  return (
    <div className="transferSectionBlock">
      <div className="transferSectionHeader">
        <div className="transferSectionInfo">
          <h1>{formatLocationLabel(transferLocation)}</h1>
          <p>Transfer Credits: {totalTransferCredits}</p>
        </div>
        {transferCourses.length > 0 && (
          <button
            type="button"
            className="btn-add-transfer-credit"
            disabled={isReadOnly}
            onClick={onAddClick}
          >
            + Add Transfer Credits
          </button>
        )}
      </div>
      {transferCourses.length === 0 ? (
        <div className="transferEmptyState">
          <p className="transferEmptyText">
            No pre-college or transfer credits added yet. Have AP, IB, or dual-enrollment credits?
          </p>
          <button
            type="button"
            className="btn-add-transfer-empty"
            disabled={isReadOnly}
            onClick={onAddClick}
          >
            + Add Transfer Credits
          </button>
        </div>
      ) : (
        <div className="transferCourseGrid">
          {transferCourses.map((course, cIdx) => (
            <ProtoCourseCard
              key={`${course.code}-${cIdx}`}
              variant={variant}
              surface="transfer"
              course={{ ...course, isTransfer: true }}
              badges={scheduleBadgeMap.get(`transfer-${cIdx}`) || []}
              onClickCourse={(courseData) =>
                onCourseClick ? onCourseClick(courseData, transferLocation) : undefined
              }
            />
          ))}
        </div>
      )}
    </div>
  )
}

export default function PrototypeMainContent({
  variant,
  isLoading,
  fetchError,
  loadCatalogData,
  catalogWithRules,
  allScheduledCourses,
  isReadOnly,
  neededCourseCodes,
  openRequirementGroupCount,
  openAddCourseDialog,
  openAddTransferDialog,
  displayedSchedule,
  enrichedYears,
  degreeAudit,
  degreeProgramsCatalog,
  scheduleBadgeMap,
  catalogBadgeMap,
  setManagedCourse,
  setInspectedRequirement,
  isAuditDrawerOpen,
  expandedProgramId,
  setExpandedProgramId,
  handleToggleProgram,
  handleAddDegreeOverride,
  handleRemoveDegreeOverride,
  setIsAuditDrawerOpen,
}) {
  return (
    <main
      className={`main-container proto-workspace proto-variant-${variant} ${
        isAuditDrawerOpen ? 'with-audit-drawer' : ''
      }`}
    >
      <div className="availableCourses">
        {isLoading ? (
          <p>Loading Courses...</p>
        ) : fetchError ? (
          <div className="noCoursesFound" style={{ padding: '1em', textAlign: 'center' }}>
            <p style={{ color: 'var(--red)', marginBottom: '0.8em' }}>{fetchError}</p>
            <button
              type="button"
              className="btn-submit"
              onClick={loadCatalogData}
              style={{ width: 'auto', padding: '0.4em 1.2em' }}
            >
              Retry
            </button>
          </div>
        ) : (
          <ProtoAvailableCourses
            variant={variant}
            onSelectCourse={openAddCourseDialog}
            onOpenAddTransferCourse={openAddTransferDialog}
            courseList={catalogWithRules}
            schedule={allScheduledCourses}
            isReadOnly={isReadOnly}
            neededCourseCodes={neededCourseCodes}
            openGroupCount={openRequirementGroupCount}
            catalogBadgeMap={catalogBadgeMap}
            activePrograms={degreeAudit.programs}
          />
        )}
      </div>

      <div className="scheduleWrapper">
        <ProtoTransferCreditsSection
          variant={variant}
          transferCourses={displayedSchedule.transferCourses || []}
          scheduleBadgeMap={scheduleBadgeMap}
          onAddClick={openAddTransferDialog}
          onCourseClick={(course, location) => setManagedCourse({ ...course, currentTerm: location })}
          isReadOnly={isReadOnly}
        />

        <div className={`scheduleArea proto-schedule-${variant}`}>
          {enrichedYears.map((year, yIdx) => {
            const yearCredits = calculateCredits(year.flat())
            return (
              <div key={yIdx} className="yearBlock">
                <div className="yearLabel">
                  <h1>Year {yIdx + 1}</h1>
                  <p>Credits in Year: {yearCredits}</p>
                </div>
                <div className="termBlock">
                  {year.map((termList, tIdx) => {
                    const termCredits = calculateCredits(termList)
                    return (
                      <div key={tIdx} className="term">
                        <div className="termLabel">
                          <h2>Term: {tIdx + 1}</h2>
                          <p>Credits in Term: {termCredits}</p>
                        </div>
                        <hr />
                        <div className="courseArea">
                          {termList.map((course, cIdx) => (
                            <ProtoCourseCard
                              key={`${course.code}-${cIdx}`}
                              variant={variant}
                              surface="term"
                              course={course}
                              badges={scheduleBadgeMap.get(`term-${yIdx}-${tIdx}-${cIdx}`) || []}
                              onClickCourse={(courseData) =>
                                setManagedCourse({ ...courseData, currentTerm: [yIdx, tIdx] })
                              }
                              onInspectRequirement={(c, validation) =>
                                setInspectedRequirement({ course: c, validation })
                              }
                            />
                          ))}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {isAuditDrawerOpen && (
        <DegreeAuditDrawer
          audit={degreeAudit}
          programsCatalog={degreeProgramsCatalog}
          catalogCourses={catalogWithRules}
          scheduledCourses={allScheduledCourses}
          degreeOverrides={displayedSchedule.degreeOverrides || []}
          selectedProgramIds={displayedSchedule.degreePrograms || []}
          expandedProgramId={expandedProgramId}
          onExpandProgram={setExpandedProgramId}
          onToggleProgram={handleToggleProgram}
          onQuickAddCourse={openAddCourseDialog}
          onAddOverride={handleAddDegreeOverride}
          onRemoveOverride={handleRemoveDegreeOverride}
          onClose={() => setIsAuditDrawerOpen(false)}
          isReadOnly={isReadOnly}
        />
      )}
    </main>
  )
}
