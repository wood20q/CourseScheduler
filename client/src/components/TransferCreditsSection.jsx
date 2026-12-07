import CourseCard from "./CourseCard";
import { 
    calculateCredits, 
    createTransferLocation, 
    formatLocationLabel 
} from "../utils/scheduleMigration";

function TransferCreditsSection({ transferCourses = [], onAddClick, onCourseClick, onInspectProgramBadge, isReadOnly = false }) {
    const totalTransferCredits = calculateCredits(transferCourses);
    const transferLocation = createTransferLocation();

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
                    {transferCourses.map((course) => (
                        <CourseCard
                            key={course.coordId || course.code}
                            course={{ ...course, isTransfer: true }}
                            degreeBadges={course.degreeBadges}
                            badgeContext="schedule"
                            surface="transfer"
                            onInspectProgramBadge={onInspectProgramBadge}
                            onClickCourse={(courseData) =>
                                onCourseClick ? onCourseClick(courseData, transferLocation) : undefined
                            }
                        />
                    ))}
                </div>
            )}
        </div>
    );
}

export default TransferCreditsSection;
