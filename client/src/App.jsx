import { useEffect, useState, useMemo } from 'react'
import AddCourseDialog from './components/AddCourseDialog'
import ManageCourseDialog from './components/ManageCourseDialog'
import ImportExportDialog from './components/ImportExportDialog'
import AddTransferCourseDialog from './components/AddTransferCourseDialog'
import RequirementInspectorModal from './components/RequirementInspectorModal'
import PrototypeSwitcher from './prototype/PrototypeSwitcher'
import PrototypeMainContent from './prototype/PrototypeMainContent'
import {
  PROTOTYPE_VARIANTS,
  buildDemoSchedule,
  computeScheduleBadgeMap,
  computeCatalogEligibilityMap,
  getProgramMeta,
} from './prototype/badgeAttribution'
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
import { evaluateDegreeAudit, getNeededCourseCodesForAudit } from './utils/degreeAudit'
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

  /* PROTOTYPE ONLY — Variant & Demo Schedule state (#59) */
  const validVariantKeys = useMemo(() => new Set(PROTOTYPE_VARIANTS.map((v) => v.key)), [])
  const [variant, setVariant] = useState(() => {
    const param = new URLSearchParams(window.location.search).get('variant')
    const upper = param ? param.toUpperCase() : ''
    return PROTOTYPE_VARIANTS.some((v) => v.key === upper) ? upper : 'A'
  })
  const [useDemoData, setUseDemoData] = useState(true)
  const [demoSchedule, setDemoSchedule] = useState(null)

  const handleVariantChange = (nextVariant) => {
    if (!validVariantKeys.has(nextVariant)) return
    setVariant(nextVariant)
    const url = new URL(window.location.href)
    url.searchParams.set('variant', nextVariant)
    window.history.replaceState({}, '', url.toString())
  }

  useEffect(() => {
    const onPopState = () => {
      const param = new URLSearchParams(window.location.search).get('variant')
      if (param && validVariantKeys.has(param.toUpperCase())) {
        setVariant(param.toUpperCase())
      }
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [validVariantKeys])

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

  /* PROTOTYPE ONLY — Derive hydrated demo schedule without effect */
  const resolvedDemoSchedule = useMemo(() => {
    return demoSchedule ?? buildDemoSchedule(catalogWithRules)
  }, [demoSchedule, catalogWithRules])

  const effectiveSchedule = !isReadOnly && useDemoData ? resolvedDemoSchedule : displayedSchedule
  const setActiveSchedule = !isReadOnly && useDemoData
    ? (updater) => {
        setDemoSchedule((prev) => {
          const base = prev ?? buildDemoSchedule(catalogWithRules)
          return typeof updater === 'function' ? updater(base) : updater
        })
      }
    : setSchedule

  // Real-time schedule validation
  const validationResult = useMemo(() => {
    return validateSchedule(effectiveSchedule, catalogWithRules)
  }, [effectiveSchedule, catalogWithRules])

  // Real-time Degree Audit evaluation
  const degreeAudit = useMemo(() => {
    return evaluateDegreeAudit({
      schedule: effectiveSchedule,
      programsCatalog: degreeProgramsCatalog,
      catalogCourses: catalogWithRules
    })
  }, [effectiveSchedule, degreeProgramsCatalog, catalogWithRules])

  const scheduleBadgeMap = useMemo(() => {
    return computeScheduleBadgeMap(effectiveSchedule, degreeAudit)
  }, [effectiveSchedule, degreeAudit])

  const catalogBadgeMap = useMemo(() => {
    return computeCatalogEligibilityMap(degreeAudit, degreeProgramsCatalog, catalogWithRules)
  }, [degreeAudit, degreeProgramsCatalog, catalogWithRules])

  const neededCourseCodes = useMemo(() => {
    return getNeededCourseCodesForAudit(degreeAudit, degreeProgramsCatalog, catalogWithRules)
  }, [degreeAudit, degreeProgramsCatalog, catalogWithRules])

  const openRequirementGroupCount = useMemo(() => {
    return degreeAudit.programs.reduce(
      (sum, prog) => sum + prog.groups.filter((g) => g.status !== 'satisfied').length,
      0
    )
  }, [degreeAudit])

  const handleToggleProgram = whenEditable((programId) => {
    const defaultGened = degreeProgramsCatalog.find((p) => p.type === 'gened')
    setActiveSchedule((prev) => {
      const current = Array.isArray(prev.degreePrograms) ? prev.degreePrograms : []
      if (current.includes(programId)) {
        if (defaultGened && programId === defaultGened.id) return prev
        return { ...prev, degreePrograms: current.filter((id) => id !== programId) }
      }
      return { ...prev, degreePrograms: [...current, programId] }
    })
  })

  const handleAddDegreeOverride = whenEditable((overrideData) => {
    setActiveSchedule((prev) => {
      const existing = Array.isArray(prev.degreeOverrides) ? prev.degreeOverrides : []
      const id = `ov-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
      return {
        ...prev,
        degreeOverrides: [...existing, { id, ...overrideData }]
      }
    })
  })

  const handleRemoveDegreeOverride = whenEditable((overrideId) => {
    setActiveSchedule((prev) => ({
      ...prev,
      degreeOverrides: (prev.degreeOverrides || []).filter((o) => o.id !== overrideId)
    }))
  })

  const openAddCourseDialog = whenEditable(setSelectedCourse)
  const openAddTransferDialog = whenEditable(() => setIsAddTransferOpen(true))

  const handleAddCourse = whenEditable(async (termList, course) => {
    try {
      const updatedSchedule = await apiAddCourse(termList, course, effectiveSchedule)
      setActiveSchedule((prev) => ({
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
    setActiveSchedule((prev) => removeCourseFromSchedule(prev, code))
    setManagedCourse(null)
    try {
      await apiRemoveCourse(code, effectiveSchedule)
    } catch {
      // client-side state already updated
    }
  })

  const handleMoveCourse = whenEditable(async (targetLocation, code) => {
    setActiveSchedule((prev) => moveCourseInSchedule(prev, code, targetLocation))
    setManagedCourse(null)
    try {
      await apiMoveCourse(targetLocation, code, effectiveSchedule)
    } catch {
      // client-side state already updated
    }
  })

  const handleUpdateCourse = whenEditable((updatedCourse) => {
    const cleanCode = updatedCourse.code.toLowerCase().trim()
    setActiveSchedule((prev) => ({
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
    setActiveSchedule((prev) => toggleCourseWaiver(prev, courseCode))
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
    setActiveSchedule(defaultGened ? { ...empty, degreePrograms: [defaultGened.id] } : empty)
  })

  const handleAddTransferCourse = whenEditable((targetLocation, newCourse) => {
    setActiveSchedule((prev) => addCourseToSchedule(prev, newCourse, targetLocation))
  })

  const allScheduledCourses = (effectiveSchedule.transferCourses || []).concat((effectiveSchedule.years || []).flat(2))

  // Enriched schedule for rendering with diagnostics
  const enrichedYears = useMemo(() => {
    return (effectiveSchedule.years || []).map((year, yIdx) => {
      return year.map((term, tIdx) => {
        return term.map((course, cIdx) => {
          const diag = validationResult.diagnosticsMap.get(`term-${yIdx}-${tIdx}-${cIdx}`)
          return {
            ...course,
            validation: diag
          }
        })
      })
    })
  }, [effectiveSchedule.years, validationResult.diagnosticsMap])

  return (
    <div className="app-container">
      <nav className="top-nav">
        <div className="navLeft">
          <h1>Course Scheduler</h1>
        </div>
        <div className="navCenterSummary">
          <p>Total Credits: {calculateTotalCredits(effectiveSchedule)}</p>
          <div className="navProgramChips">
            {degreeAudit.programs.map((prog) => {
              const meta = getProgramMeta(prog)
              return (
                <button
                  key={prog.id}
                  type="button"
                  className={`navProgramChip ${prog.status}`}
                  onClick={() => {
                    setIsAuditDrawerOpen(true)
                    setExpandedProgramId(prog.id)
                  }}
                >
                  {variant === 'C' && (
                    <span
                      className="navProgramChip-dot"
                      style={{ backgroundColor: meta.color }}
                      aria-hidden="true"
                    />
                  )}
                  {prog.name} {prog.satisfiedGroupsCount}/{prog.totalGroupsCount}
                </button>
              )
            })}
          </div>
          <button
            type="button"
            className={`btn-degree-audit-toggle ${isAuditDrawerOpen ? 'active' : ''}`}
            aria-expanded={isAuditDrawerOpen}
            onClick={() => setIsAuditDrawerOpen((prev) => !prev)}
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
      <PrototypeMainContent
        variant={variant}
        isLoading={isLoading}
        fetchError={fetchError}
        loadCatalogData={loadCatalogData}
        catalogWithRules={catalogWithRules}
        allScheduledCourses={allScheduledCourses}
        isReadOnly={isReadOnly}
        neededCourseCodes={neededCourseCodes}
        openRequirementGroupCount={openRequirementGroupCount}
        openAddCourseDialog={openAddCourseDialog}
        openAddTransferDialog={openAddTransferDialog}
        displayedSchedule={effectiveSchedule}
        enrichedYears={enrichedYears}
        degreeAudit={degreeAudit}
        degreeProgramsCatalog={degreeProgramsCatalog}
        scheduleBadgeMap={scheduleBadgeMap}
        catalogBadgeMap={catalogBadgeMap}
        setManagedCourse={setManagedCourse}
        setInspectedRequirement={setInspectedRequirement}
        isAuditDrawerOpen={isAuditDrawerOpen}
        expandedProgramId={expandedProgramId}
        setExpandedProgramId={setExpandedProgramId}
        handleToggleProgram={handleToggleProgram}
        handleAddDegreeOverride={handleAddDegreeOverride}
        handleRemoveDegreeOverride={handleRemoveDegreeOverride}
        setIsAuditDrawerOpen={setIsAuditDrawerOpen}
      />
      {selectedCourse && !isReadOnly && (
        <AddCourseDialog
          course={selectedCourse}
          schedule={effectiveSchedule}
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
          schedule={effectiveSchedule}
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
            schedule: effectiveSchedule,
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
      <PrototypeSwitcher
        current={variant}
        onChange={handleVariantChange}
        useDemoData={useDemoData}
        onToggleDemoData={() => setUseDemoData((prev) => !prev)}
      />
    </div>
  )
}

export default App
