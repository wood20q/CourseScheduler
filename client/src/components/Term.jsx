import CourseCard from "./CourseCard";
import { calculateCredits } from "../utils/scheduleMigration";

function Term({ termLabel, termList, yearIndex, termIndex, onCourseClick, onInspectRequirement, onInspectProgramBadge }) {
    const termCredits = calculateCredits(termList);
    return (
        <div className="term">
            <div className="termLabel">
                <h2>{termLabel}</h2>
                <p>Credits in Term: {termCredits}</p>
            </div>
            <hr />
            <div className="courseArea">
                {termList.map((course) => (
                    <CourseCard 
                        key={course.coordId || course.code} 
                        course={course}
                        degreeBadges={course.degreeBadges}
                        badgeContext="schedule"
                        surface="term"
                        onClickCourse={(courseData) => onCourseClick ? onCourseClick(courseData, [yearIndex, termIndex]) : undefined}
                        onInspectRequirement={onInspectRequirement}
                        onInspectProgramBadge={onInspectProgramBadge}
                    />
                ))}
            </div>
        </div>
    );
}

export default Term;
