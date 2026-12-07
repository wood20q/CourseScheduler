import { useEffect, useState, useMemo, useRef } from 'react'
import Year from './components/Year'
import AvailableCourses from './components/AvailableCourses'
import AddCourseDialog from './components/AddCourseDialog'
import ManageCourseDialog from './components/ManageCourseDialog'
import ImportExportDialog from './components/ImportExportDialog'
import TransferCreditsSection from './components/TransferCreditsSection'
import AddTransferCourseDialog from './components/AddTransferCourseDialog'
import RequirementInspectorModal from './components/RequirementInspectorModal'
import DegreeAuditDrawer from './components/DegreeAuditDrawer'
import { 
  addCourseToSchedule as apiAddCourse, 
  removeCourseFromSchedule as apiRemoveCourse, 
  moveCourseInSchedule as apiMoveCourse, 
  fetchCourses,
  fetchPrograms
} from './services/scheduleApi'
import { 
  createEmptySchedule, 
  migrateSchedule, 
  calculateTotalCredits,
  addCourseToSchedule,
  removeCourseFromSchedule,
  moveCourseInSchedule,
  toggleCourseWaiver
} from './utils/scheduleMigration'
import { validateSchedule } from './utils/requirementEngine'
import {
  evaluateDegreeAudit,
  getCatalogProgramEligibility,
  getNeededCourseCodesByProgram,
  buildCourseBadgeAttribution
} from './utils/degreeAudit'
import { getProgramMeta } from './utils/badgeMeta'
import { useScheduleSharing } from './hooks/useScheduleSharing'

function App() {
  const [schedule, setSchedule] = useState(() => {
    try {
      const saved = localStorage.getItem('course_scheduler_data')
      if (saved) {
        return migrateSchedule(JSON.parse(saved))
      }
    } catch (e) {
      console.error("Failed to load schedule from localStorage:", e)
    }
    return createEmptySchedule()
  })

  const [availCourses, setAvailCourses] = useState([])
  const [degreeProgramsCatalog, setDegreeProgramsCatalog] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [fetchError, setFetchError] = useState(null)
  const [programsError, setProgramsError] = useState(null)

  const [selectedCourse, setSelectedCourse] = useState(null)
  const [managedCourse, setManagedCourse] = useState(null)
  const [inspectedRequirement, setInspectedRequirement] = useState(null)
  const [isIODialogOpen, setIsIODialogOpen] = useState(false)
  const [isAddTransferOpen, setIsAddTransferOpen] = useState(false)
  const [isAuditDrawerOpen, setIsAuditDrawerOpen] = useState(false)
  const [expandedProgramId, setExpandedProgramId] = useState(null)
  const [programFocusRequest, setProgramFocusRequest] = useState(null)
  const focusSeqRef = useRef(0)

  const {
    setStudentName,
    setReadOnlySnapshot,
    isReadOnly,
    displayedSchedule,
    displayedStudentName,
    exportStudentName,
    whenEditable,
    handleImportSnapshot,
    handleAdoptReadOnlySnapshot
  } = useScheduleSharing(schedule, setSchedule)

  useEffect(() => {
    try {
      localStorage.setItem('course_scheduler_data', JSON.stringify(schedule))
    } catch (e) {
      console.error("Failed to save schedule to localStorage:", e)
    }
  }, [schedule])

  const loadCatalogData = () => {
    setIsLoading(true)
    const coursesPromise = fetchCourses()
      .then((data) => {
        setAvailCourses(data)
        setFetchError(null)
      })
      .catch((err) => {
        console.error("Error loading courses:", err)
        setFetchError(err.message)
      })

    const programsPromise = fetchPrograms()
      .then((data) => {
        setDegreeProgramsCatalog(Array.isArray(data) ? data : [])
        setProgramsError(null)
      })
      .catch((err) => {
        console.error("Error loading degree programs:", err)
        setProgramsError(err.message)
      })

    Promise.allSettled([coursesPromise, programsPromise]).finally(() => setIsLoading(false))
  }

  useEffect(() => {
    loadCatalogData()
  }, [])

  // Auto-select default gened Degree Program on new/legacy schedules once programs load
  useEffect(() => {
    if (!degreeProgramsCatalog || degreeProgramsCatalog.length === 0) return
    const defaultGened = degreeProgramsCatalog.find((p) => p.type === 'gened')
    if (!defaultGened) return
    setSchedule((prev) => {
      const current = Array.isArray(prev.degreePrograms) ? prev.degreePrograms : []
      if (current.length > 0) return prev
      return {
        ...prev,
        degreePrograms: [defaultGened.id]
      }
    })
  }, [degreeProgramsCatalog])

  // Augmented catalog with prerequisite/corequisite rules directly from course definitions
  const catalogWithRules = useMemo(() => {
    const baseList = availCourses || []
    return baseList.map(c => ({
      ...c,
      prerequisites: c.prerequisites || [],
      corequisites: c.corequisites || [],
      attributes: c.attributes || []
    }))
  }, [availCourses])

  // Real-time schedule validation
  const validationResult = useMemo(() => {
    return validateSchedule(displayedSchedule, catalogWithRules)
  }, [displayedSchedule, catalogWithRules])

  // Real-time Degree Audit evaluation
  const degreeAudit = useMemo(() => {
    return evaluateDegreeAudit({
      schedule: displayedSchedule,
      programsCatalog: degreeProgramsCatalog,
      catalogCourses: catalogWithRules
    })
  }, [displayedSchedule, degreeProgramsCatalog, catalogWithRules])

  const neededCodesByProgram = useMemo(() => {
    return getNeededCourseCodesByProgram(degreeAudit, degreeProgramsCatalog, catalogWithRules)
  }, [degreeAudit, degreeProgramsCatalog, catalogWithRules])

  const neededCourseCodes = useMemo(() => {
    const union = new Set()
    for (const codes of neededCodesByProgram.values()) {
      for (const code of codes) union.add(code)
    }
    return union
  }, [neededCodesByProgram])

  const selectedPrograms = useMemo(() => {
    const selectedIds = Array.isArray(displayedSchedule.degreePrograms)
      ? displayedSchedule.degreePrograms
      : []
    const catalogById = new Map((degreeProgramsCatalog || []).map((p) => [p.id, p]))
    const auditById = new Map((degreeAudit?.programs || []).map((p) => [p.id, p]))
    const seen = new Set()
    const resolved = []
    for (const id of selectedIds) {
      if (!id || seen.has(id)) continue
      seen.add(id)
      const prog = catalogById.get(id) || auditById.get(id)
      if (!prog) continue
      resolved.push({
        id: prog.id,
        name: prog.name,
        type: prog.type,
        meta: getProgramMeta(prog)
      })
    }
    return resolved
  }, [displayedSchedule.degreePrograms, degreeProgramsCatalog, degreeAudit])

  // Static catalog eligibility depends only on selected programs + catalog definitions, not Schedule placements
  const catalogEligibilityMap = useMemo(() => {
    return getCatalogProgramEligibility(
      displayedSchedule.degreePrograms,
      degreeProgramsCatalog,
      catalogWithRules
    )
  }, [displayedSchedule.degreePrograms, degreeProgramsCatalog, catalogWithRules])

  const scheduleAttributionMap = useMemo(() => {
    return buildCourseBadgeAttribution(degreeAudit)
  }, [degreeAudit])

  const openRequirementGroupCount = useMemo(() => {
    return degreeAudit.programs.reduce(
      (sum, prog) => sum + prog.groups.filter((g) => g.status !== 'satisfied').length,
      0
    )
  }, [degreeAudit])

  const handleToggleProgram = whenEditable((programId) => {
    const defaultGened = degreeProgramsCatalog.find((p) => p.type === 'gened')
    setSchedule((prev) => {
      const current = Array.isArray(prev.degreePrograms) ? prev.degreePrograms : []
      if (current.includes(programId)) {
        if (defaultGened && programId === defaultGened.id) return prev
        return { ...prev, degreePrograms: current.filter((id) => id !== programId) }
      }
      return { ...prev, degreePrograms: [...current, programId] }
    })
  })

  const handleAddDegreeOverride = whenEditable((overrideData) => {
    setSchedule((prev) => {
      const existing = Array.isArray(prev.degreeOverrides) ? prev.degreeOverrides : []
      const id = `ov-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
      return {
        ...prev,
        degreeOverrides: [...existing, { id, ...overrideData }]
      }
    })
  })

  const handleRemoveDegreeOverride = whenEditable((overrideId) => {
    setSchedule((prev) => ({
      ...prev,
      degreeOverrides: (prev.degreeOverrides || []).filter((o) => o.id !== overrideId)
    }))
  })

  const openAddCourseDialog = whenEditable(setSelectedCourse)
  const openAddTransferDialog = whenEditable(() => setIsAddTransferOpen(true))

  const handleInspectProgramBadge = (programId) => {
    if (!programId) return
    setIsAuditDrawerOpen(true)
    setExpandedProgramId(programId)
    focusSeqRef.current += 1
    setProgramFocusRequest({ programId, seq: focusSeqRef.current })
  }

  const closeAuditDrawer = () => {
    setIsAuditDrawerOpen(false)
    setProgramFocusRequest(null)
  }

  const handleAddCourse = whenEditable(async (termList, course) => {
    try {
      const updatedSchedule = await apiAddCourse(termList, course, schedule)
      setSchedule((prev) => ({
        ...prev,
        ...updatedSchedule,
        degreePrograms: updatedSchedule.degreePrograms ?? prev.degreePrograms ?? [],
        degreeOverrides: updatedSchedule.degreeOverrides ?? prev.degreeOverrides ?? []
      }))
    } catch (error) {
      alert(`Could not add course: ${error.message}`)
    }
  })

  const handleRemoveCourse = whenEditable(async (code) => {
    setSchedule((prev) => removeCourseFromSchedule(prev, code))
    setManagedCourse(null)
    try {
      await apiRemoveCourse(code, schedule)
    } catch {
      // client-side state already updated
    }
  })

  const handleMoveCourse = whenEditable(async (targetLocation, code) => {
    setSchedule((prev) => moveCourseInSchedule(prev, code, targetLocation))
    setManagedCourse(null)
    try {
      await apiMoveCourse(targetLocation, code, schedule)
    } catch {
      // client-side state already updated
    }
  })

  const handleUpdateCourse = whenEditable((updatedCourse) => {
    const cleanCode = updatedCourse.code.toLowerCase().trim()
    setSchedule((prev) => ({
      ...prev,
      transferCourses: (prev.transferCourses || []).map((c) =>
        c.code.toLowerCase().trim() === cleanCode ? { ...c, ...updatedCourse } : c
      ),
      years: (prev.years || []).map((year) =>
        year.map((term) =>
          term.map((c) =>
            c.code.toLowerCase().trim() === cleanCode ? { ...c, ...updatedCourse } : c
          )
        )
      )
    }))
    setManagedCourse(null)
  })

  const handleToggleWaiver = whenEditable((courseCode) => {
    const cleanCode = String(courseCode || '').trim().toUpperCase()
    setSchedule((prev) => toggleCourseWaiver(prev, courseCode))
    setManagedCourse((prev) => {
      if (!prev || String(prev.code || '').trim().toUpperCase() !== cleanCode) return prev
      return { ...prev, isWaived: !prev.isWaived }
    })
    setInspectedRequirement((prev) => {
      if (!prev || String(prev.course?.code || '').trim().toUpperCase() !== cleanCode) return prev
      return {
        ...prev,
        course: { ...prev.course, isWaived: !prev.course.isWaived }
      }
    })
  })

  const handleResetSchedule = whenEditable(() => {
    const defaultGened = degreeProgramsCatalog.find((p) => p.type === 'gened')
    const empty = createEmptySchedule()
    setSchedule(defaultGened ? { ...empty, degreePrograms: [defaultGened.id] } : empty)
  })

  const handleAddTransferCourse = whenEditable((targetLocation, newCourse) => {
    setSchedule((prev) => addCourseToSchedule(prev, newCourse, targetLocation))
  })

  const allScheduledCourses = (displayedSchedule.transferCourses || []).concat((displayedSchedule.years || []).flat(2))

  const enrichedTransferCourses = useMemo(() => {
    return (displayedSchedule.transferCourses || []).map((course, cIdx) => {
      const coordId = `transfer-${cIdx}`
      return {
        ...course,
        coordId,
        degreeBadges: scheduleAttributionMap.get(coordId) || []
      }
    })
  }, [displayedSchedule.transferCourses, scheduleAttributionMap])

  // Enriched schedule for rendering with diagnostics and Degree Audit badge attribution
  const enrichedYears = useMemo(() => {
    return (displayedSchedule.years || []).map((year, yIdx) => {
      return year.map((term, tIdx) => {
        return term.map((course, cIdx) => {
          const coordId = `term-${yIdx}-${tIdx}-${cIdx}`
          const diag = validationResult.diagnosticsMap.get(coordId)
          return {
            ...course,
            coordId,
            validation: diag,
            degreeBadges: scheduleAttributionMap.get(coordId) || []
          }
        })
      })
    })
  }, [displayedSchedule.years, validationResult.diagnosticsMap, scheduleAttributionMap])

  return (
    <div className="app-container">
      <nav className="top-nav">
        <div className="navLeft">
          <h1>Course Scheduler</h1>
        </div>
        <div className="navCenterSummary">
          <p>Total Credits: {calculateTotalCredits(displayedSchedule)}</p>
          <div className="navProgramChips">
            {degreeAudit.programs.map((prog) => (
              <button
                key={prog.id}
                type="button"
                className={`navProgramChip ${prog.status}`}
                onClick={() => handleInspectProgramBadge(prog.id)}
              >
                {prog.name} {prog.satisfiedGroupsCount}/{prog.totalGroupsCount}
              </button>
            ))}
          </div>
          <button
            type="button"
            className={`btn-degree-audit-toggle ${isAuditDrawerOpen ? 'active' : ''}`}
            aria-expanded={isAuditDrawerOpen}
            onClick={() => {
              if (isAuditDrawerOpen) {
                closeAuditDrawer()
              } else {
                setIsAuditDrawerOpen(true)
              }
            }}
          >
            Degree Audit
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
          <button 
            type="button" 
            className="btn-schedule-io" 
            onClick={() => setIsIODialogOpen(true)}
          >
            Import / Export
          </button>
        </div>
      </nav>
      {isReadOnly && (
        <div className="readOnlyBanner" role="status">
          <span>
            Viewing <strong>Read-Only</strong> Schedule Snapshot: <strong>{displayedStudentName}</strong>
          </span>
          <div className="readOnlyBannerActions">
            <button
              type="button"
              className="btn-submit"
              onClick={handleAdoptReadOnlySnapshot}
            >
              Import as My Schedule
            </button>
            <button
              type="button"
              className="btn-close"
              onClick={() => setReadOnlySnapshot(null)}
            >
              Exit Read-Only
            </button>
          </div>
        </div>
      )}
      {programsError && (
        <div className="apiErrorBanner" role="alert" style={{ padding: '0.6rem 1rem', background: '#fde8e8', color: 'var(--red, #b91c1c)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}>
          <span>Failed to load Degree Programs: {programsError}</span>
          <button
            type="button"
            className="btn-submit"
            onClick={loadCatalogData}
            style={{ width: 'auto', padding: '0.3em 0.9em' }}
          >
            Retry
          </button>
        </div>
      )}
      <main className={`main-container ${isAuditDrawerOpen ? 'with-audit-drawer' : ''}`}>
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
            <AvailableCourses 
              onSelectCourse={openAddCourseDialog} 
              onOpenAddTransferCourse={openAddTransferDialog}
              courseList={catalogWithRules} 
              schedule={allScheduledCourses}
              isReadOnly={isReadOnly}
              neededCourseCodes={neededCourseCodes}
              neededCodesByProgram={neededCodesByProgram}
              selectedPrograms={selectedPrograms}
              openGroupCount={openRequirementGroupCount}
              catalogEligibilityMap={catalogEligibilityMap}
              onInspectProgramBadge={handleInspectProgramBadge}
            />
          )}
        </div>
        <div className="scheduleWrapper">
          <TransferCreditsSection 
            transferCourses={enrichedTransferCourses} 
            onAddClick={openAddTransferDialog}
            onCourseClick={(course, location) => setManagedCourse({ ...course, currentTerm: location })}
            onInspectProgramBadge={handleInspectProgramBadge}
            isReadOnly={isReadOnly}
          />
          <div className="scheduleArea">
            {enrichedYears.map((year, i) => (
              <Year 
                key={i} 
                yearNumber={i + 1} 
                yearList={year} 
                onCourseClick={(course, termList) => setManagedCourse({ ...course, currentTerm: termList })}
                onInspectRequirement={(course, validation) => setInspectedRequirement({ course, validation })}
                onInspectProgramBadge={handleInspectProgramBadge}
              />
            ))}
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
            programFocusRequest={programFocusRequest}
            onExpandProgram={setExpandedProgramId}
            onToggleProgram={handleToggleProgram}
            onQuickAddCourse={openAddCourseDialog}
            onAddOverride={handleAddDegreeOverride}
            onRemoveOverride={handleRemoveDegreeOverride}
            onClose={closeAuditDrawer}
            isReadOnly={isReadOnly}
          />
        )}
      </main>
      {selectedCourse && !isReadOnly && (
        <AddCourseDialog
          course={selectedCourse}
          schedule={displayedSchedule}
          catalogCourses={catalogWithRules}
          onClose={() => setSelectedCourse(null)}
          onConfirm={handleAddCourse}
        />
      )}
      {isAddTransferOpen && !isReadOnly && (
        <AddTransferCourseDialog
          catalogCourses={catalogWithRules}
          onClose={() => setIsAddTransferOpen(false)}
          onConfirm={handleAddTransferCourse}
        />
      )}
      {managedCourse && (
        <ManageCourseDialog
          course={managedCourse}
          schedule={displayedSchedule}
          catalogCourses={catalogWithRules}
          isReadOnly={isReadOnly}
          onClose={() => setManagedCourse(null)}
          onRemove={handleRemoveCourse}
          onMove={handleMoveCourse}
          onUpdate={handleUpdateCourse}
          onToggleWaiver={handleToggleWaiver}
        />
      )}
      {isIODialogOpen && (
        <ImportExportDialog
          snapshot={{
            schedule: displayedSchedule,
            studentName: exportStudentName
          }}
          isReadOnly={isReadOnly}
          onClose={() => setIsIODialogOpen(false)}
          onImportSchedule={handleImportSnapshot}
          onViewReadOnly={setReadOnlySnapshot}
          onResetSchedule={handleResetSchedule}
        />
      )}
      {inspectedRequirement && (
        <RequirementInspectorModal
          course={inspectedRequirement.course}
          validation={inspectedRequirement.validation}
          onClose={() => setInspectedRequirement(null)}
          onToggleWaiver={isReadOnly ? undefined : handleToggleWaiver}
        />
      )}
    </div>
  )
}

export default App
