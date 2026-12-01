import { useEffect, useState, useMemo } from 'react'
import Year from './components/Year'
import AvailableCourses from './components/AvailableCourses'
import AddCourseDialog from './components/AddCourseDialog'
import ManageCourseDialog from './components/ManageCourseDialog'
import ImportExportDialog from './components/ImportExportDialog'
import TransferCreditsSection from './components/TransferCreditsSection'
import AddTransferCourseDialog from './components/AddTransferCourseDialog'
import RequirementInspectorModal from './components/RequirementInspectorModal'
import { 
  addCourseToSchedule as apiAddCourse, 
  removeCourseFromSchedule as apiRemoveCourse, 
  moveCourseInSchedule as apiMoveCourse, 
  fetchCourses 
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

const DEFAULT_STUDENT_NAME = "Chad Quick"
const STUDENT_NAME_STORAGE_KEY = "course_scheduler_student_name"

export const FALLBACK_CATALOG = [
  { id: 1, name: "Intro to Python", code: "CS120", credits: 1, description: "Intro to structured and object-oriented programming...", prerequisites: [], corequisites: [] },
  { id: 2, name: "Data Structures and Algorithms", code: "CS220", credits: 1, description: "In-depth study of data structures, complexity, and sorting.", prerequisites: [['CS120']], corequisites: [] },
  { id: 3, name: "Calculus I", code: "MATH101", credits: 1, description: "Fundamentals of limits, derivatives, and integrals.", prerequisites: [], corequisites: [] },
  { id: 10, name: "General Physics", code: "PHYS200", credits: 1, description: "Calculus-based mechanics, thermodynamics, and waves.", prerequisites: [], corequisites: [['MATH101']] },
  { id: 16, name: "Software Engineering", code: "CS350", credits: 1, description: "Methodologies for software design, testing, agile development, and team project management.", prerequisites: [['CS220', 'CS240']], corequisites: [] },
  { id: 19, name: "Cybersecurity Fundamentals", code: "CS240", credits: 1, description: "Core concepts of network security, cryptography, vulnerability assessment, and defense strategies.", prerequisites: [['CS120']], corequisites: [] }
]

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

  const [studentName, setStudentName] = useState(() => {
    try {
      const savedName = localStorage.getItem(STUDENT_NAME_STORAGE_KEY)
      return savedName !== null ? savedName : DEFAULT_STUDENT_NAME
    } catch {
      return DEFAULT_STUDENT_NAME
    }
  })

  const [availCourses, setAvailCourses] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [fetchError, setFetchError] = useState(null)

  const [selectedCourse, setSelectedCourse] = useState(null)
  const [managedCourse, setManagedCourse] = useState(null)
  const [inspectedRequirement, setInspectedRequirement] = useState(null)
  const [isIODialogOpen, setIsIODialogOpen] = useState(false)
  const [isAddTransferOpen, setIsAddTransferOpen] = useState(false)
  const [readOnlySnapshot, setReadOnlySnapshot] = useState(null)

  const isReadOnly = Boolean(readOnlySnapshot)
  const displayedSchedule = readOnlySnapshot ? readOnlySnapshot.schedule : schedule
  const displayedStudentName = readOnlySnapshot
    ? (readOnlySnapshot.studentName || 'Shared Schedule')
    : studentName

  useEffect(() => {
    try {
      localStorage.setItem('course_scheduler_data', JSON.stringify(schedule))
    } catch (e) {
      console.error("Failed to save schedule to localStorage:", e)
    }
  }, [schedule])

  useEffect(() => {
    try {
      localStorage.setItem(STUDENT_NAME_STORAGE_KEY, studentName)
    } catch (e) {
      console.error("Failed to save studentName to localStorage:", e)
    }
  }, [studentName])

  const loadCourses = () => {
    setIsLoading(true)
    fetchCourses()
      .then((data) => {
        setAvailCourses(data)
        setFetchError(null)
      })
      .catch((err) => {
        console.error("Error loading courses:", err)
        setFetchError(err.message)
      })
      .finally(() => setIsLoading(false))
  }

  useEffect(() => {
    fetchCourses()
      .then((data) => {
        setAvailCourses(data)
        setFetchError(null)
      })
      .catch((err) => {
        console.error("Error loading courses:", err)
        setFetchError(err.message)
      })
      .finally(() => setIsLoading(false))
  }, [])

  // Augmented catalog with prerequisite/corequisite rules directly from course definitions
  const catalogWithRules = useMemo(() => {
    const baseList = (availCourses && availCourses.length > 0) ? availCourses : FALLBACK_CATALOG
    return baseList.map(c => ({
      ...c,
      prerequisites: c.prerequisites || [],
      corequisites: c.corequisites || []
    }))
  }, [availCourses])

  // Real-time schedule validation
  const validationResult = useMemo(() => {
    return validateSchedule(displayedSchedule, catalogWithRules)
  }, [displayedSchedule, catalogWithRules])

  const handleAddCourse = async (termList, course) => {
    if (isReadOnly) return
    try {
      const updatedSchedule = await apiAddCourse(termList, course, schedule)
      setSchedule(updatedSchedule)
    } catch (error) {
      alert(`Could not add course: ${error.message}`)
    }
  }

  const handleRemoveCourse = async (code) => {
    if (isReadOnly) return
    setSchedule((prev) => removeCourseFromSchedule(prev, code))
    setManagedCourse(null)
    try {
      await apiRemoveCourse(code, schedule)
    } catch {
      // client-side state already updated
    }
  }

  const handleMoveCourse = async (targetLocation, code) => {
    if (isReadOnly) return
    setSchedule((prev) => moveCourseInSchedule(prev, code, targetLocation))
    setManagedCourse(null)
    try {
      await apiMoveCourse(targetLocation, code, schedule)
    } catch {
      // client-side state already updated
    }
  }

  const handleUpdateCourse = (updatedCourse) => {
    if (isReadOnly) return
    const cleanCode = updatedCourse.code.toLowerCase().trim()
    setSchedule((prev) => ({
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
  }

  const handleToggleWaiver = (courseCode) => {
    if (isReadOnly) return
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
  }

  const handleResetSchedule = () => {
    if (isReadOnly) return
    setSchedule(createEmptySchedule())
  }

  const handleAddTransferCourse = (targetLocation, newCourse) => {
    if (isReadOnly) return
    setSchedule((prev) => addCourseToSchedule(prev, newCourse, targetLocation))
  }

  const handleImportSnapshot = (newSchedule, importedName = null) => {
    setSchedule(migrateSchedule(newSchedule))
    if (typeof importedName === 'string' && importedName.trim()) {
      setStudentName(importedName.trim())
    }
    setReadOnlySnapshot(null)
  }

  const handleAdoptReadOnlySnapshot = () => {
    if (!readOnlySnapshot) return
    handleImportSnapshot(readOnlySnapshot.schedule, readOnlySnapshot.studentName)
  }

  const allScheduledCourses = (displayedSchedule.transferCourses || []).concat((displayedSchedule.years || []).flat(2))

  // Enriched schedule for rendering with diagnostics
  const enrichedYears = useMemo(() => {
    return (displayedSchedule.years || []).map((year, yIdx) => {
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
  }, [displayedSchedule.years, validationResult.diagnosticsMap])

  return (
    <div className="app-container">
      <nav className="top-nav">
        <h1>Course Scheduler</h1>
        <p>Total Credits: {calculateTotalCredits(displayedSchedule)}</p>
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
      <main className="main-container">
        <div className="availableCourses">
          {isLoading ? (
            <p>Loading Courses...</p>
          ) : fetchError ? (
            <div className="noCoursesFound" style={{ padding: '1em', textAlign: 'center' }}>
              <p style={{ color: 'var(--red)', marginBottom: '0.8em' }}>{fetchError}</p>
              <button 
                type="button" 
                className="btn-submit" 
                onClick={loadCourses}
                style={{ width: 'auto', padding: '0.4em 1.2em' }}
              >
                Retry
              </button>
            </div>
          ) : (
            <AvailableCourses 
              onSelectCourse={(course) => !isReadOnly && setSelectedCourse(course)} 
              onOpenAddTransferCourse={() => !isReadOnly && setIsAddTransferOpen(true)}
              courseList={catalogWithRules} 
              schedule={allScheduledCourses}
              isReadOnly={isReadOnly}
            />
          )}
        </div>
        <div className="scheduleWrapper">
          <TransferCreditsSection 
            transferCourses={displayedSchedule.transferCourses || []} 
            onAddClick={() => !isReadOnly && setIsAddTransferOpen(true)}
            onCourseClick={(course, location) => setManagedCourse({ ...course, currentTerm: location })}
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
              />
            ))}
          </div>
        </div>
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
          schedule={displayedSchedule}
          studentName={displayedStudentName}
          isReadOnly={isReadOnly}
          onClose={() => setIsIODialogOpen(false)}
          onImportSchedule={handleImportSnapshot}
          onViewReadOnly={(snapshot) =>
            setReadOnlySnapshot({
              schedule: snapshot.schedule,
              studentName: snapshot.studentName
            })
          }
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
