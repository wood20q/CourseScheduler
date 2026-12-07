import { useState } from "react";
import CourseCard from "./CourseCard";
import { canonicalizeCode } from "../utils/requirementEngine";
import { getProgramMeta } from "../utils/badgeMeta";

function AvailableCourses({ 
    courseList = [], 
    onSelectCourse, 
    onOpenAddTransferCourse,
    schedule = [],
    isReadOnly = false,
    neededCourseCodes = null,
    neededCodesByProgram = null,
    selectedPrograms = [],
    openGroupCount = 0,
    catalogEligibilityMap = null,
    onInspectProgramBadge
}) {
    const [searchTerm, setSearchTerm] = useState('');
    const [onlyNeeded, setOnlyNeeded] = useState(false);
    const [activeProgramIds, setActiveProgramIds] = useState([]);

    const showProgramChips = selectedPrograms.length >= 2;
    const programsKey = showProgramChips
        ? selectedPrograms.map((p) => p.id).join('\0')
        : '';
    const [prevProgramsKey, setPrevProgramsKey] = useState(programsKey);

    if (programsKey !== prevProgramsKey) {
        setPrevProgramsKey(programsKey);
        if (activeProgramIds.length > 0) {
            if (!showProgramChips) {
                setActiveProgramIds([]);
            } else {
                const validIds = new Set(selectedPrograms.map((p) => p.id));
                const next = activeProgramIds.filter((id) => validIds.has(id));
                if (next.length !== activeProgramIds.length) {
                    setActiveProgramIds(next);
                }
            }
        }
    }

    const validProgramIds = new Set(selectedPrograms.map((p) => p.id));
    const effectiveProgramIds = showProgramChips
        ? activeProgramIds.filter((id) => validProgramIds.has(id))
        : [];
    const effectiveProgramSet = new Set(effectiveProgramIds);

    const toggleProgramFilter = (programId) => {
        setActiveProgramIds((prev) => (
            prev.includes(programId)
                ? prev.filter((id) => id !== programId)
                : [...prev, programId]
        ));
    };

    const handleClearFilters = () => {
        setSearchTerm('');
        setOnlyNeeded(false);
        setActiveProgramIds([]);
    };

    // 1. Gather codes of courses already in the schedule
    // And codes of home courses satisfied by transfer courses!
    const placedCodes = new Set(
        schedule.map((course) => course?.code?.toLowerCase().trim()).filter(Boolean)
    );
    // Also include any catalog course satisfied by a placed transfer course
    schedule.forEach((course) => {
        if (course?.satisfiesCourse) {
            placedCodes.add(course.satisfiesCourse.toLowerCase().trim());
        }
    });

    // 2. Filter out already-placed courses
    const unplacedCourses = courseList.filter(
        (course) => course?.code && !placedCodes.has(course.code.toLowerCase().trim())
    );

    // 3. Filter unplaced courses by Degree Program chips, Needed for Degree toggle, and search term
    const hasActiveProgramFilter = effectiveProgramIds.length > 0;
    const term = searchTerm.toLowerCase().trim();
    const hasActiveFilters = Boolean(term || onlyNeeded || hasActiveProgramFilter);
    const displayedCourses = unplacedCourses.filter((course) => {
        const canonical = canonicalizeCode(course.code);
        if (onlyNeeded && hasActiveProgramFilter) {
            if (neededCodesByProgram) {
                const neededForSelected = effectiveProgramIds.some(
                    (progId) => neededCodesByProgram.get(progId)?.has(canonical)
                );
                if (!neededForSelected) return false;
            } else {
                const badges = catalogEligibilityMap?.get(canonical) || [];
                const eligible = badges.some((b) => effectiveProgramSet.has(b.programId));
                if (!eligible || (neededCourseCodes && !neededCourseCodes.has(canonical))) {
                    return false;
                }
            }
        } else if (onlyNeeded) {
            if (neededCourseCodes && !neededCourseCodes.has(canonical)) {
                return false;
            }
        } else if (hasActiveProgramFilter) {
            const badges = catalogEligibilityMap?.get(canonical) || [];
            if (!badges.some((b) => effectiveProgramSet.has(b.programId))) {
                return false;
            }
        }
        return (
            (course.code && course.code.toLowerCase().includes(term)) ||
            (course.name && course.name.toLowerCase().includes(term))
        );
    });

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
                    <button type="button" onClick={() => setSearchTerm('')}>Clear</button>
                )}
            </form>
            {showProgramChips && (
                <div className="program-filter-chips" role="group" aria-label="Filter by Degree Program">
                    {selectedPrograms.map((prog) => {
                        const meta = prog.meta || getProgramMeta(prog);
                        const isActive = effectiveProgramSet.has(prog.id);
                        return (
                            <button
                                key={prog.id}
                                type="button"
                                className={`program-filter-chip ${isActive ? 'active' : ''}`}
                                aria-pressed={isActive}
                                style={{ '--chip-color': meta.color, '--chip-rgb': meta.rgb }}
                                onClick={() => toggleProgramFilter(prog.id)}
                            >
                                {meta.shortName}
                            </button>
                        );
                    })}
                </div>
            )}
            <div className="coursesList">
                {displayedCourses.length > 0 ? (
                    displayedCourses.map((course) => (
                        <CourseCard 
                            key={course.code} 
                            course={course}
                            onSelectCourse={onSelectCourse}
                            isReadOnly={isReadOnly}
                            degreeBadges={catalogEligibilityMap?.get(canonicalizeCode(course.code)) || []}
                            badgeContext="catalog"
                            onInspectProgramBadge={onInspectProgramBadge}
                        />
                    ))
                ) : hasActiveFilters ? (
                    <div className="noCoursesFound">
                        <p>No courses match current filters</p>
                        <button
                            type="button"
                            className="btn-clear-filters"
                            onClick={handleClearFilters}
                        >
                            Clear filters
                        </button>
                    </div>
                ) : (
                    <p className="noCoursesFound">No more available courses</p>
                )}
            </div>
        </>
    );
}

export default AvailableCourses;
