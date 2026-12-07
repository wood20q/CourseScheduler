import { useState } from "react";
import CourseCard from "./CourseCard";
import { canonicalizeCode } from "../utils/requirementEngine";

function AvailableCourses({ 
    courseList = [], 
    onSelectCourse, 
    onOpenAddTransferCourse,
    schedule = [],
    isReadOnly = false,
    neededCourseCodes = null,
    openGroupCount = 0,
    catalogEligibilityMap = null
}) {
    const [searchTerm, setSearchTerm] = useState('');
    const [onlyNeeded, setOnlyNeeded] = useState(false);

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

    // 3. Filter unplaced courses by Needed for Degree toggle and search term
    const displayedCourses = unplacedCourses.filter((course) => {
        if (onlyNeeded && neededCourseCodes && !neededCourseCodes.has(canonicalizeCode(course.code))) {
            return false;
        }
        const term = searchTerm.toLowerCase().trim();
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
                        />
                    ))
                ) : (
                    <p className="noCoursesFound">
                        {searchTerm ? `No courses match "${searchTerm}"` : "No more available courses"}
                    </p>
                )}
            </div>
        </>
    );
}

export default AvailableCourses;
